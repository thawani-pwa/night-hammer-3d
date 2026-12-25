export class UavAudio{
 private context:AudioContext|null=null;private nodes:AudioNode[]=[];
 start(){if(this.context)return;const Ctx=window.AudioContext;if(!Ctx)return;const ctx=new Ctx();this.context=ctx;void ctx.resume();const master=ctx.createGain();master.gain.value=.045;master.connect(ctx.destination);
  const engine=ctx.createOscillator(),harmonic=ctx.createOscillator(),pulse=ctx.createOscillator(),depth=ctx.createGain(),filter=ctx.createBiquadFilter(),noise=ctx.createBufferSource(),noiseFilter=ctx.createBiquadFilter(),noiseGain=ctx.createGain();
  engine.type='sawtooth';engine.frequency.value=74;harmonic.type='triangle';harmonic.frequency.value=148;pulse.type='sine';pulse.frequency.value=9;depth.gain.value=3.5;filter.type='lowpass';filter.frequency.value=520;filter.Q.value=.8;
  const buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),data=buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*.24;noise.buffer=buffer;noise.loop=true;noiseFilter.type='lowpass';noiseFilter.frequency.value=210;noiseGain.gain.value=.15;
  pulse.connect(depth);depth.connect(engine.frequency);engine.connect(filter);harmonic.connect(filter);filter.connect(master);noise.connect(noiseFilter);noiseFilter.connect(noiseGain);noiseGain.connect(master);engine.start();harmonic.start();pulse.start();noise.start();this.nodes=[master,engine,harmonic,pulse,depth,filter,noise,noiseFilter,noiseGain];
 }
 stop(){if(!this.context)return;const ctx=this.context;const master=this.nodes[0] as GainNode;if(master)master.gain.setTargetAtTime(0,ctx.currentTime,.18);window.setTimeout(()=>{this.nodes.forEach(n=>{try{if(n instanceof OscillatorNode||n instanceof AudioBufferSourceNode)n.stop();n.disconnect();}catch{}});void ctx.close();},700);this.nodes=[];this.context=null;}
}