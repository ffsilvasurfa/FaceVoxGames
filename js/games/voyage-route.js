// The Voyage treasure hunt: nine stops round the Atlantic, one new clue (stop) a day.
// Each stop gives a passport stamp and one tile of the 3x3 treasure picture. When all nine
// are in, the picture flips over to show Treasure Island, and the tenth day sails there.
// `path` is the sea route from the previous stop, as [lon, lat] points (checked to stay off land).
// To add or change a stop, keep the path at sea: every leg starts where the last one ended.
export const START = { name: 'Rio de Janeiro', at: [-43.15, -23.2] };

export const STOPS = [
  { id: 'BR', country: 'Brazil', place: 'Salvador', flag: '🇧🇷', icon: '🥁', ink: '#1f8a3a',
    path: [[-43.15, -23.2], [-41.8, -23.4], [-40.3, -22.4], [-39.2, -19.6], [-38.5, -16], [-38.35, -13.4], [-38.55, -13.05]] },
  { id: 'IS', country: 'Iceland', place: 'Reykjavik', flag: '🇮🇸', icon: '🌋', ink: '#1d4fa8',
    path: [[-38.55, -13.05], [-38.3, -13.6], [-36.3, -12], [-34.6, -8.5], [-34.0, -6], [-33, -3], [-30, 3], [-29, 15], [-31, 30], [-33, 38], [-30, 45], [-27, 55], [-25, 62], [-23.5, 64.0], [-22.3, 64.15]] },
  { id: 'GB', country: 'United Kingdom', place: 'London', flag: '🇬🇧', icon: '💂', ink: '#c0272d',
    path: [[-22.3, 64.15], [-23.5, 64.0], [-24.5, 63.2], [-20, 62.5], [-12, 58.5], [-11.5, 54], [-11, 51.3], [-7, 49.6], [-4, 49.8], [-1, 50.3], [1.4, 50.9], [1.6, 51.3], [1.2, 51.5], [0.75, 51.5]] },
  { id: 'NO', country: 'Norway', place: 'Bergen', flag: '🇳🇴', icon: '🐟', ink: '#b3262e',
    path: [[0.75, 51.5], [1.6, 51.5], [2.6, 52.5], [3.2, 56], [4.0, 59.5], [4.75, 60.35]] },
  { id: 'PT', country: 'Portugal', place: 'Lisbon', flag: '🇵🇹', icon: '🚋', ink: '#2a7a2e',
    path: [[4.75, 60.35], [4.0, 60.2], [3.0, 57], [2.5, 53], [1.8, 51.2], [0.5, 50.3], [-3, 49.8], [-6, 48.8], [-9.8, 45], [-10, 42], [-9.7, 39], [-9.75, 38.6], [-9.35, 38.62]] },
  { id: 'MA', country: 'Morocco', place: 'Casablanca', flag: '🇲🇦', icon: '🐪', ink: '#c1272d',
    path: [[-9.35, 38.62], [-9.6, 38.5], [-9.5, 36], [-8, 33.8], [-7.65, 33.65]] },
  { id: 'SN', country: 'Senegal', place: 'Dakar', flag: '🇸🇳', icon: '🦁', ink: '#1f8a3a',
    path: [[-7.65, 33.65], [-8.5, 34], [-10.5, 32], [-12.3, 29.5], [-13.35, 28.0], [-14.5, 27], [-16.5, 24], [-17.6, 21], [-17.8, 16.5], [-17.5, 14.8]] },
  { id: 'BB', country: 'Barbados', place: 'Bridgetown', flag: '🇧🇧', icon: '🐢', ink: '#1d4fa8',
    path: [[-17.5, 14.8], [-17.8, 14.6], [-25, 14], [-40, 13.5], [-55, 13.2], [-59.2, 12.9], [-59.65, 13.0]] },
  { id: 'US', country: 'United States', place: 'New York', flag: '🇺🇸', icon: '🗽', ink: '#1d3f8a',
    path: [[-59.65, 13.0], [-59.8, 13.0], [-59.8, 13.5], [-60.1, 18], [-65, 26], [-71, 35], [-73.5, 40.2], [-73.95, 40.5]] },
];

// The treasure: a made-up island in the open Atlantic, revealed when all nine tiles are in.
export const TREASURE = { id: 'XX', country: 'Treasure Island', place: 'Treasure Island', flag: '🏴‍☠️', icon: '💰', ink: '#8a5a12',
  at: [-48, 30], radius: 0.7,
  path: [[-73.95, 40.5], [-73.8, 40.3], [-65, 37], [-55, 33], [-48.9, 30.3]] };
