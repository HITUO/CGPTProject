// Simplified rotational response with aerodynamic stability and stall authority loss.
// Educational approximation; not a validated six-degree-of-freedom aircraft model.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function integrateAttitude(state,controls,airspeed,dt,limits,condition={}){
 const dynamicScale=clamp((airspeed/35)**2,.08,1.8);
 const stallSeverity=clamp(condition.stallSeverity||0,0,1),authority=1-stallSeverity*.62,beta=condition.sideslip||0;
 const pDot=controls.aileron*1.25*dynamicScale*authority-state.p*(1.65+stallSeverity*.45);
 const qDot=controls.elevator*.95*dynamicScale*authority-state.q*(1.45+stallSeverity*.35)-Math.sin(state.pitch)*.12*dynamicScale;
 const rDot=controls.rudder*.62*dynamicScale*authority-state.r*1.35-beta*.72*dynamicScale;
 state.p+=pDot*dt;state.q+=qDot*dt;state.r+=rDot*dt;
 state.roll=clamp(state.roll+state.p*dt,-limits.maxBankRad,limits.maxBankRad);
 state.pitch=clamp(state.pitch+state.q*dt,-limits.maxPitchRad,limits.maxPitchRad);
 const coordinatedTurn=airspeed>8?Math.tan(state.roll)*9.80665/Math.max(airspeed,8):0;
 state.yaw+=(state.r+coordinatedTurn)*dt;
 return state;
}