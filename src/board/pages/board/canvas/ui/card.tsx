import Image from 'next/image';
import { type CSSProperties, memo } from 'react';

import { cx } from '@/kernel/shared/lib/class-names';
import { pick } from '@/kernel/shared/lib/collections';
import type { Sized } from '@/kernel/shared/typings';

import type { PlacedItem } from '@/board/entities/item';
import {
  authorLabel,
  isTaped,
  linkRuns,
  tiltOf,
} from '@/board/features/drawing';

import { COPY } from '../config/copy.ts';
import classes from './board-viewer.module.scss';

/** Text with its URLs as links. */
function Words({ text }: Readonly<{ text: string }>) {
  let at = 0;
  return linkRuns(text).map((run) => {
    const key = at;
    at += run.kind === 'link' ? run.href.length : run.text.length;
    return run.kind === 'link' ? (
      <a
        key={key}
        {...pick(run, 'href')}
        target="_blank"
        rel="noopener noreferrer"
      >
        {run.href}
      </a>
    ) : (
      run.text
    );
  });
}

/** An icon says nothing its card does not. */
const DECORATIVE = '';

/** An `icons/….svg` path is an image under the board's `address`; anything else is an emoji, as text. */
function Icon({
  icon,
  address,
}: Readonly<{ icon?: string | undefined; address: string }>) {
  return (
    icon !== undefined && (
      <span className={classes['icon']}>
        {icon.startsWith('icons/') ? (
          <Image
            src={`${address}/${icon}`}
            alt={DECORATIVE}
            width={1}
            height={1}
            loading="eager"
            draggable={false}
          />
        ) : (
          icon
        )}
      </span>
    )
  );
}

type PictureProps = Readonly<{
  /** A picture's own size, which its box keeps the proportions of. */
  proportions?: Sized | undefined;
  /** Where the picture is, at the size to show; its box stays empty without. */
  src?: string | undefined;
}>;

type ContentsProps = PictureProps &
  Readonly<{
    item: PlacedItem;
    /** The page's, which the icons are served under. */
    address: string;
  }>;

type CardProps = ContentsProps &
  Readonly<{
    isFound?: boolean;
    /** Whether it is the match the search stands on. */
    isCurrent?: boolean;
  }>;

function Picture({
  proportions,
  src,
  alt,
}: PictureProps & Readonly<{ alt: string }>) {
  const style = proportions && {
    aspectRatio: proportions.width / proportions.height,
  };
  return src === undefined || proportions === undefined ? (
    <div className={classes['picture']} {...{ style }} />
  ) : (
    <Image
      className={classes['picture']}
      {...{ style, src, alt }}
      {...pick(proportions, 'width', 'height')}
      // What is not near the screen is not in the page at all.
      loading="eager"
      draggable={false}
    />
  );
}

/** What stands in an item's paper, before who wrote it. */
function Contents({ item, address, proportions, src }: ContentsProps) {
  switch (item.kind) {
    case 'sticky': {
      return (
        <>
          {item.done === true && <span className={classes['tick']}>✓</span>}
          <Icon {...pick(item, 'icon')} {...{ address }} />
          <div className={classes['body']}>
            <Words {...pick(item, 'text')} />
          </div>
        </>
      );
    }
    case 'text': {
      return (
        <div className={classes['body']}>
          <Words {...pick(item, 'text')} />
        </div>
      );
    }
    case 'zone': {
      return (
        <>
          <Icon {...pick(item, 'icon')} {...{ address }} />
          <div className={classes['title']}>
            <Words text={item.title} />
          </div>
        </>
      );
    }
    case 'image': {
      return (
        <>
          <Picture {...{ proportions, src }} alt={item.caption ?? ''} />
          <div className={classes['caption']}>
            <Words text={item.caption ?? ''} />
          </div>
        </>
      );
    }
    default: {
      const unknown: never = item;
      throw new Error(`no card for ${JSON.stringify(unknown)}`);
    }
  }
}

/** The classes that say which paper an item is on. */
function paperOf(item: PlacedItem): string {
  switch (item.kind) {
    case 'sticky': {
      return cx(classes['sticky'], classes[`c-${item.color}`]);
    }
    case 'zone': {
      return cx(classes['zone'], classes[`c-${item.color ?? 'gray'}`]);
    }
    case 'text': {
      return cx(classes['text'], classes[`size-${item.size}`]);
    }
    case 'image': {
      return cx(classes['image']);
    }
    default: {
      const unknown: never = item;
      throw new Error(`no paper for ${JSON.stringify(unknown)}`);
    }
  }
}

/** One item of the board where it stands, as tall as its own text makes it. */
export const Card = memo(
  ({
    item,
    address,
    proportions,
    src,
    isFound = false,
    isCurrent = false,
  }: CardProps) => {
    const author = authorLabel(item.author);
    const style: CSSProperties & Record<'--tilt', string> = {
      '--tilt': `${tiltOf(item.id, item.kind)}deg`,
      left: item.x,
      top: item.y,
      width: item.w,
      height: item.kind === 'zone' ? item.h : undefined,
    };
    return (
      <div
        data-id={item.id}
        className={cx(
          classes['item'],
          paperOf(item),
          isTaped(item.id) && classes['taped'],
          item.fresh === true && classes['fresh'],
          isFound && classes['found'],
          isCurrent && classes['current'],
        )}
        {...{ style }}
      >
        <Contents {...{ item, address, proportions, src }} />
        {author !== undefined && (
          <span className={classes['by']}>{author}</span>
        )}
        {item.fresh === true && (
          <span className={classes['fresh-tag']}>{COPY.freshTag}</span>
        )}
      </div>
    );
  },
);
