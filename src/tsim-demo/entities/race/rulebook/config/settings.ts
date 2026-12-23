/** The layers of the real net. A run crosses one neuron in each. */
export const LAYERS = 18;

/** The columns of a run: the words it starts from, then the layers. */
export const COLUMNS = LAYERS + 1;

/** Neurons drawn in a layer, where the real net has 3,072. */
export const NEURONS = 6;

/**
 * How far a race moves on at a time, in seconds. It is a power of two, and the
 * rules use nothing but plain arithmetic, so that every browser gets the same
 * race out of the same moves.
 */
export const TICK = 1 / 128;

/** How fast a racer rides when neither hurrying nor holding back, in layers a second. */
export const TOP_SPEED = 1.15;

/** A spike's speed, as a share of a racer's. */
export const SPIKE_SPEED = 0.48;

/** How much slower than the clock the race runs, so that there is time to look. */
export const PACE = 0.46;

/** How long a jump lasts, in seconds. */
export const JUMP_SECONDS = 0.27;

/**
 * The longest a neuron keeps a racer, in seconds. The time spent waiting counts
 * towards its ring for that racer alone and adds no charge: the neuron neither
 * fires sooner nor sends anything for it.
 */
export const LONGEST_WAIT = 2.5;

/** The most of a ring one spike fills or empties. */
export const MOST_OF_A_RING = 0.8;

/** How many times over a spike counts at a neuron that has long been silent. */
export const EASIEST = 5;

/** How often a neuron of base 1 fires at normal traffic, in firings a second. */
export const USUAL_RATE = 2.6;

/**
 * Spikes in the train a neuron of base 1 sends down each strand of a wire. A
 * neuron that runs have come through sends more, so a road grows harder to ride
 * the more it is used. That fills no ring faster: a train counts for as much
 * however long it is.
 */
export const TRAIN_PER_STRAND = 1.2;

/** The most spikes in a train. */
export const LONGEST_TRAIN = 16;

/** A train of more spikes than this has them closer together instead of being longer. */
export const LOOSE_TRAIN = 3;

/** How likely a neuron is to turn black, if that starves no neuron ahead. */
export const BLACK_CHANCE = 0.8;

/**
 * The least a neuron may be fed once black has cancelled white, as a share of
 * all that reaches it. Below zero, so a neuron may be fed more black than white.
 */
export const LEAST_FED = -0.1;

/** How much of a ring a black spike empties, against what a white one fills. */
export const BLACK_WEIGHT = 0.5;

/** How soon a silent neuron starts to shrug off black. */
export const SHRUG = 3;

/**
 * The columns that have spikes on their wires: this many before the hindmost
 * racer and this many past the foremost. They go by the racers, not by what
 * anyone's screen shows, so that everyone works out the same spikes.
 */
export const COLUMNS_BEHIND = 3;
export const COLUMNS_AHEAD = 6;

/** The columns around each racer where only spikes and racers move a ring: past this many before it, up to this many after. */
export const LIVE_BEHIND = 2;
export const LIVE_AHEAD = 3;

/** How near a spike has to be to hit a racer, and how far apart those in a wake ride, in layers. */
export const HIT_REACH = 0.026;
export const WAKE_GAP = 0.034;

/** How long running into a spike slows a racer, in seconds. One that was hurrying is slowed for twice as long. */
export const STUMBLE_SECONDS = 0.8;

/** How long after that no spike can hit it, so that it has time to jump. */
export const GRACE_SECONDS = 0.2;

/** How fast a racer that has stumbled moves on, as a share of its speed. */
export const STUMBLE_SPEED = 0.12;

/** How long a neuron remembers being busy, in seconds. */
export const HEAT_SECONDS = 8;
