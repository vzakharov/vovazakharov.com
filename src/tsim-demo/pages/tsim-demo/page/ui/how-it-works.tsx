import classes from './below-the-race.module.scss';

export function HowItWorks() {
  return (
    <section className={classes['how']}>
      <p>
        Each neuron is a ferry. White spikes fill its ring and black ones empty
        it. When the ring is full, the neuron fires a train of spikes down every
        wire, and you leave right behind them.
      </p>
      <p>
        The dot in a neuron shows which kind it sends, and that changes with
        every word. Leave through a black one and its spikes travel to the same
        place as you, where they empty the ring while you wait.
      </p>
      <p>
        A spike in your path turns red, or gets a red border if it’s black. Jump
        over a white one and it’s caught in your wake and turns amber: it lands
        when you do and helps to fill the next ring. Black ones you just leave
        behind. Fall, and you let go of all of them.
      </p>
      <p>
        The bigger a neuron and the brighter its wires, the more spikes it sends
        for the coming word. Big neurons fire often, so you won’t wait there for
        long, but in longer trains, so there is more to run into. All the wires
        you can choose from look equally bright, because a neuron fires down
        every one at once, so look at where they lead.
      </p>
      <p>
        Every word that makes it into the sky is a lesson. The brain takes one
        step of its ordinary training on it, and nearly all its connections
        shift a little. Then the wires ahead are drawn for the next word: a{' '}
        <span className={classes['added']}>green strand</span> is there only
        because of what this race has taught, and a{' '}
        <span className={classes['gone']}>dotted pink one</span> is gone because
        of it. Don’t read much into any single strand, though. A neuron sends a
        spike or it doesn’t, so the slightest push tips some of them over, and a
        lesson a hundred times weaker would redraw three quarters as many.
      </p>
      <p>
        You can change your mind about the next wire while you wait, and you are
        never kept long. A dotted arc comes round the ring the other way, and
        when it meets the filled part you go, whether or not the neuron has
        fired. That arc is your patience and fills the ring for you alone, so
        the neuron sends nothing for it.
      </p>
    </section>
  );
}
