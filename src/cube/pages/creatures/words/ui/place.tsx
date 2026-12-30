import { fillSlots } from '@/kernel/shared/i18n';

import { calledAs, type InRoomOf } from '@/cube/entities/world';

import COPY from '../config/messages/en.json';

/** Where in the cube `room` is, by the letters on its door. */
export const Place = ({ room }: InRoomOf) =>
  fillSlots(COPY.place, { floor: room.n, room: calledAs(room) });
