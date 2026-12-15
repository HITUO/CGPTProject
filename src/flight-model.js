// Simplified aerodynamic model in SI units.
// Educational approximation only; not validated against a real aircraft.
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const norm=v=>Math.hypot(v[0],v[1],v[2]);
const unit=v=>{const n=norm(v)||1;return [v[0]/n,v[1]/n,v[2]/n]};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

function rotateAroundAxis(vector,axis,angle){
  const c=Math.cos(angle),s=Math.sin(angle),d=dot(axis,vector),cr=cross(axis,vector);
  return [vector[0]*c+cr[0]*s+axis[0]*d*(1-c),vector[1]*c+cr[1]*s+axis[1]*d*(1-c),vector[2]*c+cr[2]*s+axis[2]*d*(1-c)];
}

export function calculateAerodynamics(input, aircraft){
  const {velocity,wind,yaw,pitch,roll,flaps,gear,altitude}=input;
  const air=[velocity[0]-wind[0],velocity[1]-wind[1],velocity[2]-wind[2]];
  const airspeed=norm(air),airDir=airspeed>0.01?unit(air):[0,0,1];
  const forward=unit([Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)]);
  const flightPath=Math.asin(clamp(airDir[1],-1,1));
  const aoa=pitch-flightPath-aircraft.zeroLiftAoARad;
  const headingAir=Math.atan2(airDir[0],airDir[2]);
  const sideslip=Math.atan2(Math.sin(headingAir-yaw),Math.cos(headingAir-yaw));
  const density=1.225*Math.exp(-Math.max(0,altitude)/8500);
  const q=.5*density*airspeed*airspeed;
  const flapLift=flaps*.006;
  const cl=clamp(aircraft.liftSlope*aoa+.28+flapLift,0,aircraft.maxLiftCoefficient);
  const cd=aircraft.baseDragCoefficient+aircraft.inducedDragFactor*cl*cl+(gear?aircraft.gearDrag:0)+flaps*aircraft.flapDragPerDegree;
  const liftN=q*aircraft.wingAreaM2*cl;
  const dragN=q*aircraft.wingAreaM2*cd;
  const up=[0,1,0],projectedUp=[up[0]-airDir[0]*airDir[1],up[1]-airDir[1]*airDir[1],up[2]-airDir[2]*airDir[1]];
  let liftDir=norm(projectedUp)>.001?unit(projectedUp):[0,1,0];
  liftDir=unit(rotateAroundAxis(liftDir,forward,roll));
  const lift=[liftDir[0]*liftN/aircraft.massKg,liftDir[1]*liftN/aircraft.massKg,liftDir[2]*liftN/aircraft.massKg];
  const drag=[-airDir[0]*dragN/aircraft.massKg,-airDir[1]*dragN/aircraft.massKg,-airDir[2]*dragN/aircraft.massKg];
  const stallSpeed=Math.max(aircraft.stallSpeedMS-aircraft.flapStallReductionMS*(flaps/30),12);
  const stallRatio=clamp((stallSpeed+4-airspeed)/4,0,1);
  const stallWarning=airspeed<stallSpeed+5;
  const loadFactor=liftN/(aircraft.massKg*9.80665);
  return {airspeed,aoa,sideslip,liftCoefficient:cl,dragCoefficient:cd,lift,drag,stallSpeed,stallWarning,stallRatio,loadFactor,density,forward};
}

export function windVector(speedKnots,directionDegrees,gustKnots=0,timeSeconds=0){
  const speed=(speedKnots+gustKnots*Math.sin(timeSeconds*1.7)*.5)*.514444;
  const angle=directionDegrees*Math.PI/180;
  // Direction is the direction the wind blows TOWARD, clockwise from north.
  return [Math.sin(angle)*speed,0,Math.cos(angle)*speed];
}
