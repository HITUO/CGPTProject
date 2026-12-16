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
export function calculateAerodynamics(input,aircraft){
 const {velocity,wind,yaw,pitch,roll,flaps,gear,altitude}=input;
 const altitudeAGL=Math.max(0,input.altitudeAGL??altitude);
 const estimatedWingspan=Math.sqrt(aircraft.wingAreaM2*7.5);
 const groundEffect=clamp(1-altitudeAGL/(estimatedWingspan*.8),0,1)**2;
 const groundEffectLift=1+.085*groundEffect;
 const inducedDragScale=1-.24*groundEffect;
 const air=[velocity[0]-wind[0],velocity[1]-wind[1],velocity[2]-wind[2]];
 const airspeed=norm(air),airDir=airspeed>.01?unit(air):[0,0,1];
 const forward=unit([Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)]);
 const flightPath=Math.asin(clamp(airDir[1],-1,1));
 const aoa=pitch-flightPath-aircraft.zeroLiftAoARad;
 const headingAir=Math.atan2(airDir[0],airDir[2]);
 const sideslip=Math.atan2(Math.sin(headingAir-yaw),Math.cos(headingAir-yaw));
 const density=1.225*Math.exp(-Math.max(0,altitude)/8500),q=.5*density*airspeed*airspeed;
 const flapLift=flaps*.006;
 const linearCl=clamp(aircraft.liftSlope*aoa+.28+flapLift,0,aircraft.maxLiftCoefficient);
 const stallAngle=aircraft.stallAoARad||15*Math.PI/180;
 const postStall=clamp((aoa-stallAngle)/(12*Math.PI/180),0,1);
 // Beyond critical AoA the wing progressively loses lift.
 const cl=aoa>stallAngle?linearCl*(1-.62*postStall):linearCl;
 const stallSpeed=Math.max(aircraft.stallSpeedMS-aircraft.flapStallReductionMS*(flaps/30),12);
 const aoaSeverity=clamp((aoa-stallAngle*.82)/(stallAngle*.75),0,1);
 const speedSeverity=clamp((stallSpeed*1.22-airspeed)/(stallSpeed*.38),0,1);
 const stallSeverity=Math.max(aoaSeverity,speedSeverity);
 const stallWarning=aoa>stallAngle*.78||airspeed<stallSpeed*1.25;
 const cd=aircraft.baseDragCoefficient+aircraft.inducedDragFactor*cl*cl*inducedDragScale+(gear?aircraft.gearDrag:0)
  +flaps*aircraft.flapDragPerDegree+Math.min(.18,Math.abs(sideslip)*.35)+stallSeverity*.22;
 const liftN=q*aircraft.wingAreaM2*cl*groundEffectLift,dragN=q*aircraft.wingAreaM2*cd;
 const up=[0,1,0],projectedUp=[up[0]-airDir[0]*airDir[1],up[1]-airDir[1]*airDir[1],up[2]-airDir[2]*airDir[1]];
 let liftDir=norm(projectedUp)>.001?unit(projectedUp):[0,1,0];
 liftDir=unit(rotateAroundAxis(liftDir,forward,roll));
 const lift=[liftDir[0]*liftN/aircraft.massKg,liftDir[1]*liftN/aircraft.massKg,liftDir[2]*liftN/aircraft.massKg];
 const drag=[-airDir[0]*dragN/aircraft.massKg,-airDir[1]*dragN/aircraft.massKg,-airDir[2]*dragN/aircraft.massKg];
 const stallRatio=clamp(Math.max(stallSeverity,postStall*.75),0,1);
 const buffet=clamp(stallSeverity*.9+postStall*.45,0,1);
 const loadFactor=liftN/(aircraft.massKg*9.80665);
 return {airspeed,aoa,sideslip,liftCoefficient:cl,dragCoefficient:cd,lift,drag,stallSpeed,stallAngle,stallWarning,stallRatio,stallSeverity,buffet,loadFactor,density,forward,groundEffect,groundEffectLift,inducedDragScale};
}
export function windShearFactor(altitudeMeters){return clamp(1-Math.max(0,altitudeMeters)/240,0,1)}
export function windVector(speedKnots,directionDegrees,gustKnots=0,timeSeconds=0,altitudeMeters=0){
 const layer=clamp(Math.max(0,altitudeMeters)/240,0,1);
 const surfaceFactor=.72+.28*layer;
 const gustWave=Math.sin(timeSeconds*1.7+Math.max(0,altitudeMeters)*.014);
 const speed=(speedKnots*surfaceFactor+gustKnots*surfaceFactor*gustWave*.5)*.514444;
 const angle=directionDegrees*Math.PI/180+(1-layer)*.075;
 const verticalGust=Math.sin(timeSeconds*2.2+Math.max(0,altitudeMeters)*.021)*gustKnots*.514444*.12*(1-layer);
 return [Math.sin(angle)*speed,verticalGust,Math.cos(angle)*speed];
}