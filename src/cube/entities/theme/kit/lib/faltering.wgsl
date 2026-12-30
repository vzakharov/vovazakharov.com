// The flashes of a light that fails, each light's its own.

import package::cube::shared::lib::flashes::FLASH_EVERY;
import package::gpu::shared::shader::hash::{hashOf, unitOf};

/// How many flashes one light may have in an hour of the shared clock.
const HOUR_FLASHES = u32(3600.0 / FLASH_EVERY);

/// 1 while the light rolled from `word` fails, 0 while it does not, at an
/// instant of the shared clock: `often` is the share of the times it could
/// fail that it does, and it could once in FLASH_EVERY seconds.
fn faltering(seconds: f32, hour: u32, word: u32, often: f32) -> f32 {
  let fit = hashOf(word, u32(seconds / FLASH_EVERY) + hour * HOUR_FLASHES);
  let lasts = mix(0.08, 0.3, unitOf(fit));
  let starts = (FLASH_EVERY - lasts) * unitOf(hashOf(fit, 2u));
  let since = fract(seconds / FLASH_EVERY) * FLASH_EVERY - starts;
  let fails = unitOf(hashOf(fit, 1u)) < often;
  return select(0.0, 1.0, fails && since >= 0.0 && since < lasts);
}
