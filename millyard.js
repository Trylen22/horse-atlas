// The yard of the Old Mill, in metres from the middle of the bridge (0,-560). Shared by the building, the
// papers on the door, Gus and the mission that has to get past him.
export const FRONT=[-8.05,0,-15.45];                    // the door, in the mill's own metres; out of it is east
export const COVER=[[1.6,-45.5,4.6,1.5,'wood'],[-5.6,-33.5,4.4,1.8,'sacks'],[9.6,-36.5,4.6,1.5,'wood']];
export const world=([x,z])=>[x,z-560];
export const DOOR=[-7.72,-575.45],PORCH=[-5.1,-575.45];
// His round: [x,z,seconds he stops,heading he looks along while he does (0 = south, toward the bridge; PI = north)]
export const ROUND=[[-4.2,-575.6,2.6,.2],[-3.4,-588.5,2.8,3.1],[5.4,-591.5,3,2.5],[6.6,-580,2.2,1.2],[1.5,-573.6,2.4,.1]];
