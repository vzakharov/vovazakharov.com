/** The colours the story's frame draws round the picture: the set, and the words under it. */
export const STORY_PALETTE = {
  /** The wall behind the set, a shade off the ink so the outlines read. */
  wall: '#24202b',
  /** The set's wooden cabinet, its darker grain, and the panel under the screen. */
  cabinet: '#7a4a2a',
  grain: '#5e3820',
  panel: '#2e2a30',
  /** The knobs and the antenna's rods. */
  knob: '#d9cfb8',
  rod: '#b9bcc2',
  /** The words: sung, being sung, and still to come. */
  sung: '#fff6dc',
  singing: '#ffd23f',
  coming: '#6f6878',
  /** Behind the ident's flashes, black as the footage it stands in for. */
  void: '#000000',
  /** The burnt edge the ident's burning flash creeps in from: char, and its deepest. */
  char: '26, 12, 4',
  charred: '8, 4, 2',
} as const;
