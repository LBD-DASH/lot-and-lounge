/** Rule-of-thumb leave-home times. Every buffer is labelled. Not a guarantee. */

export const PARKING_BUFFERS = {
  garage: { minutes: 10, label: 'Garage or walkable terminal lot' },
  valet: { minutes: 15, label: 'Valet' },
  economy: { minutes: 25, label: 'Economy or off-airport shuttle' },
  dropoff: { minutes: 5, label: 'Drop-off (someone else is driving)' },
} as const;

export type ParkingBufferId = keyof typeof PARKING_BUFFERS;

export const AIRLINE_WINDOW = { domestic: 120, international: 180 } as const;
export const BAG_BUFFER_MIN = 30;
export const HOUSE_BUFFER_MIN = 10;

export type LeaveStep = {
  label: string;
  detail: string;
  minutes: number;
  at: Date;
};

export type LeavePlan = {
  leave: Date;
  totalMinutes: number;
  steps: LeaveStep[];
  formula: string;
};

export function planLeave(input: {
  flight: Date;
  international: boolean;
  bags: boolean;
  parking: ParkingBufferId;
  driveMin: number;
}): LeavePlan {
  const airline = input.international ? AIRLINE_WINDOW.international : AIRLINE_WINDOW.domestic;
  const bags = input.bags ? BAG_BUFFER_MIN : 0;
  const parking = PARKING_BUFFERS[input.parking].minutes;
  const house = HOUSE_BUFFER_MIN;
  const drive = input.driveMin;
  const total = airline + bags + parking + drive + house;
  const leave = new Date(input.flight.getTime() - total * 60000);
  const at = (minutesAfterLeave: number) => new Date(leave.getTime() + minutesAfterLeave * 60000);

  const airlineLabel = input.international ? 'International arrival window' : 'Domestic arrival window';
  const airlineDetail = input.international
    ? 'Common airline suggestion: be at the airport 3 hours before an international departure.'
    : 'Common airline suggestion: be at the airport 2 hours before a domestic departure.';

  let cursor = 0;
  const steps: LeaveStep[] = [
    {
      label: 'Leave home',
      detail: 'Suggested time. A guide, not a guarantee.',
      minutes: 0,
      at: leave,
    },
    {
      label: 'Leaving the house',
      detail: 'Rule of thumb to lock up and get in the car.',
      minutes: house,
      at: at((cursor += house)),
    },
    {
      label: 'Drive',
      detail: 'The drive time you entered. This is not live traffic.',
      minutes: drive,
      at: at((cursor += drive)),
    },
    {
      label: PARKING_BUFFERS[input.parking].label,
      detail: 'Rule of thumb to park and reach the terminal. Not a shuttle timetable.',
      minutes: parking,
      at: at((cursor += parking)),
    },
    {
      label: input.bags ? 'Bag drop' : 'No checked bag',
      detail: input.bags
        ? 'Rule of thumb for a bag-drop queue, on top of the airline window.'
        : 'No extra bag-drop allowance.',
      minutes: bags,
      at: at((cursor += bags)),
    },
    {
      label: airlineLabel,
      detail: airlineDetail,
      minutes: airline,
      at: input.flight,
    },
  ];

  const bits = [
    `${input.international ? '3 h international window' : '2 h domestic window'}`,
    bags ? '30 min bag drop' : '0 min bags',
    `${parking} min ${PARKING_BUFFERS[input.parking].label.toLowerCase()}`,
    `${drive} min drive`,
    `${house} min leaving the house`,
  ];
  const formula = `Leave home = flight time − ${bits.join(' − ')}.`;

  return { leave, totalMinutes: total, steps, formula };
}

export function formatLeaveTime(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
