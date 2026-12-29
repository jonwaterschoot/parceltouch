/* Stages. Each string is one rack, bottom to top, two characters per parcel: a kind and a label.
   Kinds: t tree, d drop, b brain, p pad. Labels: 1 heart, 2 star, 3 moon.
   match  what has to be the same to stack parcels: 'kind' or 'label'
   vans   vehicles that each take one kind and come back empty after leaving
   route  delivery stops in order, first to last
   The Simple Touch plays 8 slots (pads P03 to P09, then P00), so racks, vans and route together stay at 8 or fewer.
   Run "node test/levels.test.js" after every change. */
(function (root) {
  const PT = root.PT = root.PT || {};
  PT.levels = [
    { name: 'Depot', match: 'kind', height: 3, won: 'Your order left the depot.',
      intro: 'Fill a rack with one kind and one label. The load leaves, and the rack is free again.',
      racks: ['d1t2t1', 't1d1d2', 'd1t2t1', 'd2t2d2', ''] },
    { name: 'Busy depot', match: 'kind', height: 4, won: 'Your order waits at the dock.',
      intro: 'More racks. Knotted? Push a rack over, or throw a parcel out.',
      racks: ['d3d1t2t2', 'd3b2b3t1', 'd3t2t2d3', 't1d1b2d1', 'b3t1d1b2', 'b3t1b3b2', ''] },
    { name: 'Loading dock', match: 'kind', height: 5, won: 'Your order is on its way.',
      intro: 'Pads go by car, trees by truck, brains by plane, drops by boat. One label per load.',
      racks: ['t1d1b2d2p1', 'd1b2p2d2d1', 't1p1d2p2t1', ''],
      vans: [{ kind: 'p', cap: 2 }, { kind: 't', cap: 3 }, { kind: 'b', cap: 2 }, { kind: 'd', cap: 3 }] },
    { name: 'Sorting centre', match: 'label', height: 4, won: 'Your order is out for delivery.',
      intro: 'Here the labels must match. Keep one kind to a rack to stay on time.',
      racks: ['t1t1d1b3', 'p2b3b1d1', 't2t2d3b1', 't2t1p2d3', 'd3b3p2d1', 'b1d3b3d1', 'b1p2t1t2', ''] },
    { name: 'Delivery route', match: 'kind', height: 4, won: 'Your order is at the door.',
      intro: 'Deliver in order, house by house. The last door is yours.',
      racks: ['b2t1p1d1', 't3b1p2d2', 'b3d3t1d2', 'b3p1p3t2', ''],
      route: 'b1p3p1d2t2d1d3b3d2t1p1p2b3t1t3b2' },
  ];
})(globalThis);
