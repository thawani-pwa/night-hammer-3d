export class UavAudio{
 private context:AudioContext|null=null;private nodes:AudioNode[]=[];
 start(){if(this.context)return;const Ctx=window.AudioContext;if(!Ctx)return;const ctx=new Ctx();this.context=ctx;void ctx.resume();const master=ctx.createGain();master.gain.value=.055;master.connect(ctx.destination);
  const low=ctx.createOscillator(),high=ctx.createOscillator(),lfo=ctx.createOscillator(),depth=ctx.createGain(),filter=ctx.createBiquadFilter();
  low.type='sawtooth';low.frequency.value=92;high.type='triangle';high.frequency.value=184;lfo.type='sine';lfo.frequency.value=7.5;depth.gain.value=5;filter.type='lowpass';filter.frequency.value=620;filter.Q.value=.7;
  lfo.connect(depth);depth.connect(low.frequency);low.connect(filter);high.connect(filter);filter.connect(master);low.start();high.start();lfo.start();this.nodes=[master,low,high,lfo,depth,filter];
 }
 stop(){if(!this.context)return;const ctx=this.context;const master=this.nodes[0] as GainNode;if(master)master.gain.setTargetAtTime(0,ctx.currentTime,.18);window.setTimeout(()=>{this.nodes.forEach(n=>{try{if(n instanceof OscillatorNode)n.stop();n.disconnect();}catch{}});void ctx.close();},700);this.nodes=[];this.context=null;}
}