import classes from './doorway.module.scss';

/** The wall by the door, before the first machine: the hall's name, and what there is to know. */
export function Doorway() {
  return (
    <div className={classes['doorway']}>
      <h1>
        Arc<i>a</i>de
      </h1>
      <p>
        No two machines here hold the same game, and nobody made any of them. By
        the door they are the games you half know. The further you walk, the
        less you will.
      </p>
      <p>Some cannot be won. The machines do not say which.</p>
    </div>
  );
}
