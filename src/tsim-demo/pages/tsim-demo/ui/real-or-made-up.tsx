import classes from './below-the-race.module.scss';

const PAPER = '/papers/spiking-race';

export function RealOrMadeUp() {
  return (
    <section className={classes['real']}>
      <div className={classes['columns']}>
        <div>
          <h2>Comes from the net</h2>
          <ul>
            <li>The words, and how likely each one is</li>
            <li>When a sentence can end</li>
            <li>
              Two kinds of spike that cancel each other out. That comes from the
              way this model was turned into spikes. In a brain all spikes are
              alike, and what differs is the neuron
            </li>
            <li>
              The clock: spikes hop one step per tick, and a neuron fires once
              enough of them have arrived
            </li>
            <li>
              Busy neurons fire many spikes in a row, so traffic comes in trains
            </li>
            <li>A route that is used a lot gets busier</li>
          </ul>
        </div>
        <div>
          <h2>Made up for the game</h2>
          <ul>
            <li>
              The wires, and how few there are: 6 neurons in each layer where
              the real net has 3,072
            </li>
            <li>
              You: a spike that survives each neuron, picks its way out and
              outruns the others. A real one is used up there, and fresh ones
              leave on every wire
            </li>
            <li>
              That a neuron lets you go once you have waited long enough. A real
              one does nothing until enough has arrived
            </li>
            <li>Collisions. Real spikes pass each other without noticing</li>
            <li>
              That a neuron which has come to fire twice as often as at first
              lets no racer in
            </li>
            <li>
              Catching spikes in your wake. The neuron gets the same ones it
              would have got, only sooner
            </li>
            <li>
              That a neuron sends only one kind of spike for each word. A real
              one mostly does, but takes some back
            </li>
            <li>
              White that always fills and black that always empties. In the net
              about half the wires turn a spike into its opposite, and enough
              black ones make a neuron fire too
            </li>
            <li>
              How few black ones there are: about one in seven here, half in the
              net
            </li>
            <li>
              That a neuron which has just fired is hard to fill, and one that
              has long been silent fills easily and shrugs off black. Otherwise
              parts of this small net fall silent for good
            </li>
            <li>The race, the finish and the score</li>
          </ul>
        </div>
      </div>
      <p className={classes['source']}>
        The words were worked out in advance, from Gemma 3 270M converted to
        spikes. So your lessons change this sketch’s traffic but not its words,
        and every race starts afresh. The paper{' '}
        <a href={PAPER}>There’s Something Inside Me</a> measures what a spiking
        model does when intruders race through it and change its weights.
      </p>
    </section>
  );
}
