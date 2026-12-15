// Simplified rotational response with angular-rate state.
// This is an educational approximation, not a validated six-degree-of-freedom model.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function integrateAttitude(state,controls,airspeed,dt,limits){
  const dynamicScale=clamp((airspeed/35)**2,.08,1.8);
  const pDot=controls.aileron*1.25*dynamicScale-state.p*1.65;
  const qDot=controls.elevator*.95*dynamicScale-state.q*1.45;
  const rDot=controls.rudder*.62*dynamicScale-state.r*1.35;
  state.p+=pDot*dt;
  state.q+=qDot*dt;
  state.r+=rDot*dt;
  state.roll=clamp(state.roll+state.p*dt,-limits.maxBankRad,limits.maxBankRad);
  state.pitch=clamp(state.pitch+state.q*dt,-limits.maxPitchRad,limits.maxPitchRad);
  const coordinatedTurn=airspeed>8?Math.tan(state.roll)*9.80665/Math.max(airspeed,8):0;
  state.yaw+=(state.r+coordinatedTurn)*dt;
  return state;
}
