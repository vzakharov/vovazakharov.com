"""Owner-dispatched Island flight. No URLs, credentials or provider bodies in CI logs."""

import ipaddress
import json
import os
import re
import secrets
import subprocess
import sys
import tarfile
import tempfile
import time
import urllib.error
import urllib.request
from datetime import datetime
from pathlib import Path
from uuid import UUID
from zoneinfo import ZoneInfo

HERE = Path(__file__).resolve().parent
WRANGLER_CONFIG = HERE.parents[2] / "backends/island/wrangler.jsonc"
WORKER = "island-flights"
IMAGE = "docker.io/vastai/kvm:ubuntu_desktop_22.04-2025-11-21"
COUNTRIES = ["FI", "EE", "LV", "LT", "PL", "DE", "SE", "NO", "NL"]
GPUS = ["RTX 3080", "RTX 3080 Ti", "RTX 3090", "RTX 4070 Ti", "RTX 4080", "RTX 4090"]
DISK = 75
LIMIT = 0.50
SECONDS = 1800


class Failure(Exception):
    """Only raise with safe, fixed messages."""


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def api(url, token, method="GET", body=None):
    data = None if body is None else json.dumps(body).encode()
    request = urllib.request.Request(url, data, {
        "Authorization": "Bearer " + token, "Content-Type": "application/json",
    }, method=method)
    try:
        with urllib.request.build_opener(NoRedirect).open(request, timeout=15) as response:
            return json.load(response)
    except urllib.error.HTTPError as error:
        raise Failure(f"API returned HTTP {error.code}") from None
    except (OSError, ValueError):
        raise Failure("Network failure or malformed API response") from None


def vast(path, method="GET", body=None, key=None):
    return api("https://console.vast.ai/api/" + path,
               key or os.environ["VAST_API_KEY"], method, body)


def instances(key=None):
    result = vast("v1/instances", key=key)
    if (result.get("success") is not True or result.get("next_token")
            or not isinstance(result.get("instances"), list)):
        raise Failure("Could not verify the full Vast instance list")
    return result["instances"]


def choose(offers):
    eligible = []
    for item in offers:
        try:
            if (item["verification"] == "verified" and item["vms_enabled"] is True
                    and item["rentable"] is True and item["rented"] is False
                    and not item.get("is_bid") and item["num_gpus"] == 1
                    and item["gpu_name"].replace("_", " ") in GPUS
                    and item["geolocation"].split(",")[-1].strip() in COUNTRIES
                    and item["direct_port_count"] >= 7 and item["disk_space"] >= DISK
                    and item["reliability"] >= .98 and item["duration"] >= SECONDS
                    and type(item["id"]) is int and item["id"] > 0
                    and 0 < item["dph_total"] < LIMIT):
                eligible.append(item)
        except (KeyError, AttributeError, TypeError):
            continue
    if not eligible:
        raise Failure("No eligible nearby desktop under $0.50/hour")
    return min(eligible, key=lambda offer: offer["dph_total"])


def search():
    result = vast("v0/bundles", "POST", {
        "limit": 100, "type": "ondemand", "allocated_storage": DISK,
        "verified": {"eq": True}, "rentable": {"eq": True}, "rented": {"eq": False},
        "num_gpus": {"eq": 1}, "vms_enabled": {"eq": True},
        "gpu_name": {"in": GPUS + [gpu.replace(" ", "_") for gpu in GPUS]},
        "geolocation": {"in": COUNTRIES}, "direct_port_count": {"gte": 7},
        "duration": {"gte": SECONDS}, "disk_space": {"gte": DISK},
        "reliability": {"gte": .98}, "dph_total": {"lt": LIMIT},
        "order": [["dph_total", "asc"]],
    })
    offers = result["offers"]
    return choose([offers] if isinstance(offers, dict) else offers)


def cloudflare(path, method="GET", body=None):
    account = os.environ["CLOUDFLARE_ACCOUNT_ID"]
    token = os.environ.get("ISLAND_EMAIL_TOKEN") if path.startswith("email/") else None
    result = api(f"https://api.cloudflare.com/client/v4/accounts/{account}/{path}",
                 token or os.environ["CLOUDFLARE_API_TOKEN"], method, body)
    if result.get("success") is not True:
        raise Failure("Cloudflare rejected the request")
    return result["result"]


def email(subject, text):
    to = os.environ["ISLAND_EMAIL_TO"]
    result = cloudflare("email/sending/send", "POST", {
        "to": to, "from": os.environ["ISLAND_EMAIL_FROM"],
        "subject": subject, "text": text,
    })
    if to not in result.get("delivered", []) + result.get("queued", []):
        raise Failure("Email was not accepted")


def notify(origin, invite, deadline):
    remaining = int((deadline - time.time()) // 60)
    if remaining < 5:
        raise Failure("Too little time left to issue a flight")
    cutoff = datetime.fromtimestamp(deadline, ZoneInfo("Europe/Moscow")).strftime("%H:%M")
    email(f"Island is ready · fly until {cutoff} Moscow time",
          f"{origin}/#{UUID(invite)}\n\n"
          f"About {remaining} minutes left when this email was sent. "
          f"The GPU shuts down at {cutoff} Moscow time.\n\n"
          "Use this link yourself or forward it to one friend. Opening it is safe. "
          "The first person to press Play takes the seat. Keep that tab open.\n\n"
          "WASD to move, Q/E for altitude, arrows to look, [ ] for time, "
          "F for FPS. Click World to try #0 Earth.")


def deploy(directory, label, host_key, token, cleanup_key):
    subdomain = cloudflare("workers/subdomain")["subdomain"]
    if not re.fullmatch(r"[a-z0-9-]+", subdomain):
        raise Failure("Check the workers.dev subdomain")
    path = directory / "worker.json"
    path.write_text(json.dumps({
        "HOST_KEY": host_key, "LAUNCH_TOKEN": token,
        "FLIGHT_LABEL": label, "VAST_CLEANUP_KEY": cleanup_key,
    }))
    # Do not pass SSH or mail credentials to the deployment process.
    env = {k: os.environ[k] for k in ("PATH", "HOME", "CLOUDFLARE_API_TOKEN",
                                      "CLOUDFLARE_ACCOUNT_ID")}
    env.update(CI="true", WRANGLER_SEND_METRICS="false")
    subprocess.run(["pnpm", "exec", "wrangler", "deploy", "--name", WORKER,
                    "--config", str(WRANGLER_CONFIG), "--secrets-file", str(path)],
                   env=env, check=True, capture_output=True, timeout=150)
    path.unlink()
    origin = f"https://{WORKER}.{subdomain}.workers.dev"
    for _ in range(12):
        try:
            status = api(origin + "/lease", token)
        except Failure:
            time.sleep(3)
            continue
        if status.get("deadline") or "invite" not in status:
            raise Failure("The previous flight is still closing")
        return origin
    raise Failure("Worker unavailable or previous lease pending")


def ssh_target(item, directory):
    address = ipaddress.IPv4Address(item["public_ipaddr"])
    ports = item.get("ports") or {}
    direct = ports.get("22/tcp") if isinstance(ports, dict) else None
    port = int(direct[0]["HostPort"] if direct else item["machine_dir_ssh_port"])
    if not address.is_global or not 1 <= port <= 65535:
        raise Failure("Invalid SSH address")
    return ["ssh", "-F", "/dev/null", "-i", str(directory / "identity"), "-p", str(port),
            "-o", "BatchMode=yes", "-o", "IdentitiesOnly=yes", "-o", "ConnectTimeout=6",
            "-o", "StrictHostKeyChecking=accept-new",
            "-o", f"UserKnownHostsFile={directory}/known_hosts", f"root@{address}"]


def start_renderer(directory, origin, host_key, label, instance_id, deadline):
    print("Waiting for the desktop and SSH")
    while time.time() < deadline - 600:
        time.sleep(10)
        try:
            items = instances()
        except Failure:
            continue
        item = next((vm for vm in items if vm["id"] == instance_id), None)
        if not item or item.get("actual_status") != "running":
            continue
        if item.get("label") != label or not 0 < item["dph_total"] < LIMIT:
            raise Failure("Rental identity or rate changed")
        if not item.get("public_ipaddr") or not (item.get("ports") or item.get("machine_dir_ssh_port")):
            continue
        ssh = ssh_target(item, directory)
        try:
            if subprocess.run(ssh + ["true"], capture_output=True, timeout=10).returncode == 0:
                break
        except subprocess.TimeoutExpired:
            pass
    else:
        raise Failure("Desktop did not boot within 20 minutes")

    print("Starting the NVENC sender and Real renderer")
    (directory / "hostkey").write_text(host_key)
    with tempfile.TemporaryFile() as bundle:
        with tarfile.open(fileobj=bundle, mode="w:gz") as archive:
            for name in ("native.py", "desktop.sh", "out"):
                archive.add(HERE / name, arcname=name)
            archive.add(directory / "hostkey", arcname="hostkey")
        bundle.seek(0)
        command = ('set -eu; umask 077; cd "$(mktemp -d)"; tar xzf -; '
                   f'exec bash desktop.sh {origin}')
        subprocess.run(ssh + [command], stdin=bundle, capture_output=True,
                       check=True, timeout=270)


def state_path():
    return Path(os.environ["RUNNER_TEMP"]) / "island-flight.json"


def order(offer, label):
    # Write ahead of the only PUT. A lost response must never cause a second order.
    state_path().write_text(json.dumps({"label": label}))
    result = vast(f"v0/asks/{offer['id']}", "PUT", {
        "image": IMAGE, "vm": True, "runtype": "ssh_direct", "disk": DISK,
        "label": label, "cancel_unavail": True,
    })
    instance_id = result.get("new_contract")
    if result.get("success") is not True or type(instance_id) is not int or instance_id <= 0:
        raise Failure("Order failed or the result was uncertain")
    return instance_id


def cleanup():
    if not state_path().exists():
        return
    label = json.loads(state_path().read_text())["label"]
    if not re.fullmatch(r"island-" + re.escape(os.environ["GITHUB_RUN_ID"]) + r"-[a-f0-9]{24}", label):
        raise Failure("Invalid cleanup identity")
    absent = 0
    for _ in range(12):
        try:
            matches = [vm for vm in instances() if vm.get("label") == label]
            if not matches:
                absent += 1
                if absent >= 3:
                    print("Confirmed no matching Vast rental remains")
                    return
            else:
                absent = 0
                for vm in matches:
                    if type(vm["id"]) is int and vm["id"] > 0:
                        vast(f"v0/instances/{vm['id']}", "DELETE")
        except Failure:
            absent = 0
        time.sleep(5)
    raise Failure("Removal unconfirmed! Check Vast Instances immediately")


def flight(directory, origin, token, host_key, label, offer):
    lease = origin + "/lease"
    deadline = api(lease, token, "POST", {})["deadline"] / 1000
    if not SECONDS - 60 < deadline - time.time() <= SECONDS + 5:
        raise Failure("Invalid shutdown time")
    print(f"Shutdown armed. Ordering a single desktop at ${offer['dph_total']:.3f}/h plus traffic")
    instance_id = order(offer, label)
    try:
        start_renderer(directory, origin, host_key, label, instance_id, deadline)
        while time.time() < deadline - 300:
            status = api(lease, token)
            if status.get("invite"):
                notify(origin, status["invite"], deadline)
                print("Real renderer connected. Email accepted. Waiting for shutdown.")
                time.sleep(max(0, deadline - time.time() - 3))
                return
            time.sleep(4)
        raise Failure("Renderer readiness timed out")
    finally:
        # Only shorten an acknowledged order. An ambiguous PUT keeps the full
        # watchdog window in case the new instance takes time to become visible.
        try:
            api(lease, token, "DELETE")
        except Failure:
            pass  # The independent deadline and runner cleanup remain armed.


def main():
    mode = os.environ["FLIGHT_MODE"]
    if mode == "cleanup":
        return cleanup()
    if mode not in ("check", "launch"):
        raise Failure("Unknown mode")
    for name in ("CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID", "ISLAND_EMAIL_FROM",
                 "ISLAND_EMAIL_TO", "VAST_API_KEY", "ISLAND_SSH_KEY"):
        if not os.environ.get(name, "").strip():
            raise Failure("Missing " + name)
    for name in ("ISLAND_EMAIL_TO", "ISLAND_EMAIL_FROM"):
        if not re.fullmatch(r"[\w.+-]+@[\w.-]+\.[a-zA-Z]+", os.environ[name]):
            raise Failure("Expected one email address")
    cleanup_key = os.environ.get("VAST_CLEANUP_KEY") or os.environ["VAST_API_KEY"]
    with tempfile.TemporaryDirectory() as tmp:
        directory = Path(tmp)
        identity = directory / "identity"
        identity.write_text(os.environ["ISLAND_SSH_KEY"].strip() + "\n")
        identity.chmod(0o600)
        subprocess.run(["ssh-keygen", "-y", "-P", "", "-f", str(identity)],
                       check=True, capture_output=True)
        print("Checking Vast account and looking for nearby offers")
        if any((vm.get("label") or "").startswith("island-") for vm in instances()):
            raise Failure("An Island rental already exists")
        if cleanup_key != os.environ["VAST_API_KEY"]:
            instances(cleanup_key)
        label = f"island-{os.environ['GITHUB_RUN_ID']}-{secrets.token_hex(12)}"
        host_key, token = secrets.token_hex(32), secrets.token_hex(32)
        print("Publishing the dedicated guest Worker")
        origin = deploy(directory, label, host_key, token, cleanup_key)
        if mode == "check":
            email("Island flight check", "The private notification channel works. No GPU was rented.")
            print("Test email accepted. No rental requested.")
            search()
            print("Eligible offer found")
            return
        flight(directory, origin, token, host_key, label, search())


if __name__ == "__main__":
    try:
        main()
    except Failure as error:
        sys.exit(str(error))
    except Exception as error:
        # API/SSH exceptions may contain credentials, guest links or untrusted text.
        sys.exit(f"Island operation failed ({type(error).__name__})")
