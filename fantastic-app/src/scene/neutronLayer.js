import {eventAt} from '../physics/eventEngine.js';
import {wavelengthColor,speed} from '../physics/neutron.js';

const SVG_NS='http://www.w3.org/2000/svg';

// Persistent composited sprites keep each ball visible while the WebGL
// instrument, plots and inspector are updated independently.
export class NeutronLayer{
  constructor(host){
    this.element=document.createElement('div');this.element.className='neutronLayer';
    this.element.setAttribute('aria-hidden','true');host.append(this.element);
    this.trails=document.createElementNS(SVG_NS,'svg');this.trails.classList.add('neutronTrails');this.element.append(this.trails);
    this.nodes=new Map();this.events=null;this.visible=[];
  }
  render({events,timeS,camera,width,height,band,ballSize,selectedEventId,activeEventIds,numbered=false,trails=false}){
    if(events!==this.events){
      const ids=new Set(events.map(e=>e.id));
      for(const [id,item] of this.nodes)if(!ids.has(id)){item.node.remove();item.trail.remove();this.nodes.delete(id)}
      this.events=events;
      const wavelengths=events.flatMap(e=>[e.lambdaI,e.lambdaF]).filter(Number.isFinite);
      this.band=[Math.min(band[0],...wavelengths),Math.max(band[1],...wavelengths)];
    }
    const active=activeEventIds?new Set(activeEventIds):null,visibleIds=new Set();
    this.visible=[];
    for(const event of events){
      if(active&&!active.has(event.id)||timeS<event.emissionS||timeS>event.finalTimeS+.0012)continue;
      const state=eventAt(event,timeS),point=camera.project(state.position,width,height);
      if(!point||point.x<-ballSize||point.y<-ballSize||point.x>width+ballSize||point.y>height+ballSize)continue;
      const sampleTime=event.history?.find(h=>h.state==='SAMPLE')?.timeS;
      const wavelength=Number.isFinite(sampleTime)&&timeS>=sampleTime?event.lambdaF:state.lambdaA??event.lambdaI;
      const selected=event.id===selectedEventId,size=ballSize;
      let item=this.nodes.get(event.id);
      if(!item){
        const node=document.createElement('div');node.className='neutronBall';
        const number=document.createElement('span');node.append(number);this.element.append(node);
        const trail=document.createElementNS(SVG_NS,'path');this.trails.append(trail);
        item={node,number,trail};this.nodes.set(event.id,item);
      }
      const {node,number}=item;
      if(item.wavelength!==wavelength){
        item.wavelength=wavelength;
        item.rgb=wavelengthColor(wavelength,this.band).slice(0,3).map(v=>Math.round(v*255));
        node.style.setProperty('--neutron-color',`rgb(${item.rgb.join(',')})`);
        item.trail.setAttribute('stroke',`rgb(${item.rgb.join(',')})`);
      }
      if(item.size!==size){
        node.style.width=`${size}px`;node.style.height=`${size}px`;
        node.style.setProperty('--ball-edge',`${Math.min(1,size*.08)}px`);
        node.style.setProperty('--ball-ring',`${Math.min(1.5,size*.06)}px`);
        node.style.setProperty('--ball-label',`${Math.min(10,size*.4)}px`);
        item.size=size;
      }
      if(item.selected!==selected){node.classList.toggle('selected',selected);item.selected=selected}
      const label=numbered&&size>=18&&Math.hypot(state.position.x,state.position.y,state.position.z)>=.18?String(event.channel+1):'';
      if(number.textContent!==label)number.textContent=label;
      const transform=`translate3d(${point.x-size/2}px,${point.y-size/2}px,0)`;
      if(item.transform!==transform){node.style.transform=transform;item.transform=transform}
      const tail=[];
      if(trails&&timeS<=event.finalTimeS&&((active?.size??events.length)<=30||selected)){
        const fromS=Math.max(event.emissionS,timeS-Math.min(.0012,.12/speed(wavelength)));
        for(const segment of event.segments){
          const from=Math.max(segment.startS,fromS),to=Math.min(segment.endS,timeS);
          if(to<=from)continue;
          const a=camera.project(eventAt(event,from).position,width,height),b=camera.project(eventAt(event,to).position,width,height);
          if(a&&b)tail.push([a,b]);
        }
      }
      const path=tail.map(([a,b])=>`M${a.x},${a.y}L${b.x},${b.y}`).join('');
      if(item.path!==path){item.trail.setAttribute('d',path);item.path=path}
      if(node.hidden)node.hidden=false;
      if(item.trail.style.display)item.trail.style.display='';
      visibleIds.add(event.id);
      this.visible.push({x:point.x,y:point.y,size,rgb:item.rgb,selected,label,tail});
    }
    for(const [id,item] of this.nodes)if(!visibleIds.has(id)&&!item.node.hidden){item.node.hidden=true;item.trail.style.display='none'}
  }
  drawSnapshot(context,ratioX,ratioY){
    context.save();context.scale(ratioX,ratioY);
    context.lineWidth=2;context.globalAlpha=.28;
    for(const ball of this.visible){
      context.strokeStyle=`rgb(${ball.rgb.join(',')})`;
      for(const [a,b] of ball.tail){context.beginPath();context.moveTo(a.x,a.y);context.lineTo(b.x,b.y);context.stroke()}
    }
    context.globalAlpha=1;
    for(const ball of this.visible){
      const {x,y,size,rgb,selected,label}=ball,r=size/2,edge=Math.min(1,size*.08),ring=Math.min(1.5,size*.06);
      const shade=context.createRadialGradient(x-r*.35,y-r*.4,r*.08,x,y,r);
      shade.addColorStop(0,'#fff');shade.addColorStop(.18,`rgb(${rgb.join(',')})`);
      shade.addColorStop(1,`rgb(${rgb.map(v=>Math.round(v*.32)).join(',')})`);
      context.beginPath();context.arc(x,y,r-edge/2,0,Math.PI*2);context.fillStyle=shade;context.fill();
      context.lineWidth=edge;context.strokeStyle='#102d39';context.stroke();
      if(selected){context.beginPath();context.arc(x,y,r-edge-ring/2,0,Math.PI*2);context.lineWidth=ring;context.strokeStyle='#fff';context.stroke()}
      if(label){context.font=`bold ${Math.min(10,size*.4)}px sans-serif`;context.textAlign='center';context.textBaseline='middle';context.lineWidth=2.5;context.strokeStyle='#153741';context.strokeText(label,x,y);context.fillStyle='#fff';context.fillText(label,x,y)}
    }
    context.restore();
  }
}
