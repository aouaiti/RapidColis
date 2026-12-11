# RapidColis

Emploi du temps sous contraintes pour un centre de livraison de colis (données fictives).
Weekly timetabling under constraints for a parcel delivery hub (fictional data).

- Isometric animation of the hub / animation isométrique du centre
- Supply chain and scheduling diagrams, weekly timetable and charts
- FR / EN

```
npm install
npm run dev
npm test
```

The scheduler in `src/schedule.js` is a greedy heuristic for the demo; the planned version uses a constraint solver.

Isometric drawing kit from [anatomy](https://github.com/wheresryan22/anatomy) (MIT, see `src/iso/LICENSE`).
