/** Speech as files: WAV (16-bit) and MP3, in the browser and in Node alike. */

export function wavBlob(channels:readonly Float32Array[],sampleRate:number):Blob{
  const length=channels[0]?.length??0;if(!length||channels.some(c=>c.length!==length)||!Number.isInteger(sampleRate)||sampleRate<8000||sampleRate>96000||channels.length>2)throw Error('Invalid audio waveform.');
  const bytes=new ArrayBuffer(44+length*channels.length*2),view=new DataView(bytes),text=(at:number,s:string)=>{for(let i=0;i<s.length;i++)view.setUint8(at+i,s.charCodeAt(i));};
  text(0,'RIFF');view.setUint32(4,bytes.byteLength-8,true);text(8,'WAVE');text(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,channels.length,true);view.setUint32(24,sampleRate,true);view.setUint32(28,sampleRate*channels.length*2,true);view.setUint16(32,channels.length*2,true);view.setUint16(34,16,true);text(36,'data');view.setUint32(40,bytes.byteLength-44,true);
  let at=44;for(let i=0;i<length;i++)for(const channel of channels){const v=Math.max(-1,Math.min(1,channel[i]));view.setInt16(at,v<0?v*32768:v*32767,true);at+=2;}
  return new Blob([bytes],{type:'audio/wav'});
}

/** The speech as a mono MP3 at 128 kbps. The encoder (LAME, about 150 KB) loads the first time. */
export async function mp3Blob(samples: Float32Array, sampleRate: number): Promise<Blob> {
  const { Mp3Encoder } = await import('@breezystack/lamejs');
  // MP3 takes only some rates: anything else is resampled to 44.1 kHz.
  const rates = [8000, 11025, 12000, 16000, 22050, 24000, 32000, 44100, 48000];
  let rate = sampleRate, data = samples;
  if (!rates.includes(rate)) {
    rate = 44100;
    data = new Float32Array(Math.round(samples.length * rate / sampleRate));
    for (let i = 0; i < data.length; i++) {
      const x = i * sampleRate / rate, j = Math.floor(x), f = x - j;
      data[i] = (samples[j] ?? 0) * (1 - f) + (samples[j + 1] ?? samples[j] ?? 0) * f;
    }
  }
  const pcm = new Int16Array(data.length);
  for (let i = 0; i < data.length; i++) pcm[i] = Math.max(-1, Math.min(1, data[i])) * 0x7fff;
  const encoder = new Mp3Encoder(1, rate, 128), parts: BlobPart[] = [];
  for (let i = 0; i < pcm.length; i += 1152 * 20) parts.push(encoder.encodeBuffer(pcm.subarray(i, i + 1152 * 20)).slice());
  parts.push(encoder.flush().slice());
  return new Blob(parts, { type: 'audio/mpeg' });
}
