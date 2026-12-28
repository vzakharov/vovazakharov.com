/**
 * The map's colours, as the stylesheet names them: `floor` a room walked,
 * `seen` one only seen, `door` a door opened, `doorSeen` one only seen, `own`
 * the border of rooms the player bought, `theirs` of ones somebody else did,
 * `seam` the line between two rooms open to each other, `paper` the light parts of the marks, whose dark ones are `wall`, `scribble`
 * what is drawn on the sheet that marks a drawing, and `score` the mark of a
 * score.
 */
export type Palette = Record<
  | 'fog'
  | 'floor'
  | 'seen'
  | 'wall'
  | 'door'
  | 'doorSeen'
  | 'portal'
  | 'own'
  | 'theirs'
  | 'me'
  | 'walker'
  | 'seam'
  | 'paper'
  | 'scribble'
  | 'score',
  string
>;

/** `element`'s palette, read off its `--atlas-<name>` properties. */
export function paletteOf(element: Element): Palette {
  const style = getComputedStyle(element);
  const read = (name: string) =>
    style.getPropertyValue(`--atlas-${name}`).trim();
  return {
    fog: read('fog'),
    floor: read('floor'),
    seen: read('seen'),
    wall: read('wall'),
    door: read('door'),
    doorSeen: read('door-seen'),
    portal: read('portal'),
    own: read('own'),
    theirs: read('theirs'),
    me: read('me'),
    walker: read('walker'),
    seam: read('seam'),
    paper: read('paper'),
    scribble: read('scribble'),
    score: read('score'),
  };
}
