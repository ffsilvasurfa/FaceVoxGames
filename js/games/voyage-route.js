// The Voyage story (Fiona, 21 Dec): the King Cobra coral necklace has been stolen from the Mumbai
// Museum of Antiquities. Follow the thief's tracks round the world in your ship, The Mongoose, and find
// the necklace before Pirate Pike and her shifty crew. One new stop (clue) a day.
// Each stop gives a passport stamp and one tile of a 3x3 picture; when all nine are in, the picture
// flips over to show the island where the necklace is hidden, and the tenth day sails there.
// `path` is the sea route from the previous stop, as [lon, lat] points (checked to stay off land).
// To add or change a stop, keep the path at sea: every leg starts where the last one ended.
export const START = { name: 'Mumbai', at: [72.7, 18.85], flag: '🇮🇳' };

export const STOPS = [
  { id: 'TZ', country: 'Tanzania', place: 'Dar es Salaam', flag: '🇹🇿', icon: '🦒', ink: '#1f8a3a',
    path: [[72.7, 18.85], [70, 16], [60, 8], [52, 0], [45, -4.5], [40.5, -7.0], [39.45, -6.85]] },
  { id: 'ZA', country: 'South Africa', place: 'Cape Town', flag: '🇿🇦', icon: '🐧', ink: '#1d4fa8',
    path: [[39.45, -6.85], [41, -9], [42, -15], [40.5, -20], [37.5, -24.5], [35.5, -28], [31, -32], [27, -34.5], [20, -35.4], [18.0, -34.5], [18.1, -33.9], [18.3, -33.88]] },
  { id: 'NA', country: 'Namibia', place: 'Walvis Bay', flag: '🇳🇦', icon: '🦩', ink: '#c0272d',
    path: [[18.3, -33.88], [17.5, -33.5], [15.5, -29], [14.0, -24], [14.35, -22.95]] },
  { id: 'BR', country: 'Brazil', place: 'Salvador', flag: '🇧🇷', icon: '🥁', ink: '#1f8a3a',
    path: [[14.35, -22.95], [12, -22], [-10, -16], [-30, -14], [-38.0, -13.7], [-38.35, -13.4], [-38.55, -13.05]] },
  { id: 'SN', country: 'Senegal', place: 'Dakar', flag: '🇸🇳', icon: '🦁', ink: '#1f8a3a',
    path: [[-38.55, -13.05], [-38.3, -13.6], [-36.3, -12], [-34.6, -8.5], [-34.0, -6], [-33, -3], [-30, 3], [-22, 12], [-17.9, 14.4], [-17.5, 14.8]] },
  { id: 'PT', country: 'Portugal', place: 'Lisbon', flag: '🇵🇹', icon: '🚋', ink: '#2a7a2e',
    path: [[-17.5, 14.8], [-17.8, 16.5], [-17.6, 21], [-16.5, 24], [-14.5, 27], [-13.35, 28.0], [-12.3, 29.5], [-10.5, 32], [-9.5, 36], [-9.75, 38.6], [-9.35, 38.62]] },
  { id: 'GB', country: 'United Kingdom', place: 'London', flag: '🇬🇧', icon: '💂', ink: '#c0272d',
    path: [[-9.35, 38.62], [-9.75, 38.6], [-10, 42], [-9.8, 45], [-6, 48.8], [-3, 49.8], [-1, 50.3], [1.4, 50.9], [1.6, 51.3], [1.2, 51.5], [0.75, 51.5]] },
  { id: 'FI', country: 'Finland', place: 'Helsinki', flag: '🇫🇮', icon: '🦌', ink: '#1d4fa8',
    path: [[0.75, 51.5], [1.6, 51.5], [2.6, 52.5], [5, 55], [7.5, 57.6], [10.9, 58.0], [11.5, 57], [12.0, 56.3], [12.65, 56.05], [12.75, 55.7], [12.9, 55.3], [14.2, 54.9], [15.6, 54.9], [19.5, 56.5], [20.5, 58], [22, 59.3], [24.95, 60.05]] },
  { id: 'IS', country: 'Iceland', place: 'Reykjavik', flag: '🇮🇸', icon: '🌋', ink: '#1d4fa8',
    path: [[24.95, 60.05], [22, 59.3], [20.5, 58], [19.5, 56.5], [15.6, 54.9], [14.2, 54.9], [12.9, 55.3], [12.75, 55.7], [12.65, 56.05], [12.0, 56.3], [11.5, 57], [10.9, 58.0], [7.5, 57.6], [4.5, 57.9], [3.5, 59.5], [0.5, 61.2], [-3, 61.8], [-12, 63], [-20, 62.5], [-24.5, 63.2], [-23.5, 64.0], [-22.3, 64.15]] },
];

// The final stop (Fiona, 21 Dec): Rio de Janeiro, where a sneaky Cobra Baddy, in love with the
// cobra-shaped necklace, has it. When The Mongoose arrives it slithers away into the bush and leaves
// the necklace behind, while Pirate Pike's crew shout and shake their fists. Revealed when all nine
// tiles are in; sailed the day after.
export const TREASURE = { id: 'BR', country: 'Brazil', place: 'Rio de Janeiro', flag: '🇧🇷', icon: '🐍', ink: '#1f8a3a', final: true,
  path: [[-22.3, 64.15], [-23.5, 64.0], [-24.5, 63.2], [-30, 55], [-34, 41], [-30, 25], [-29, 10], [-31, 0], [-33, -6], [-34.5, -10], [-37, -16], [-39, -20], [-40.5, -22.6], [-42, -23.4], [-43.15, -23.2]] };
