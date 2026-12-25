/** What a script of its own may stop at, by the mark it stands for; the rest are written as we do. */
export const OWN_MARKS: Readonly<Record<'.' | ',', readonly string[]>> = {
  '.': [
    '10 16|30 36',
    '22 22|26 26',
    '24 13 24 35 26 15 24',
    '13 13|33 33|16 16|36 36',
    '14 34|16 36',
    '20 26',
    '16 36',
  ],
  ',': ['24 26', '15 26', '35 26', '24 24', '14 24 26'],
};

/** A question asked of a line that runs left, which is asked the other way round. */
export const ASKED_LEFT = '41 30 10 01 02 24|26 26';

/** How many letters a word may have at the most, whatever is put after it. */
export const LONGEST_WORD = 9;

/** What no word may have in it once it is in Latin letters. */
export const RUDE =
  /fu[ck]|fag|shit|cunt|kunt|nig|cock|kok|dick|dik|rape|puta|pizd|hui|huy|kike|slut|twat|wank|anus|porn|nazi|sex/;
