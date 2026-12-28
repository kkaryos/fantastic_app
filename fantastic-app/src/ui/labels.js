// Label placement for the 3D view. Every returned label is inside the view and
// overlaps neither another label nor one of the fixed information boxes.
const overlaps=(a,b,gap)=>a.x-a.w/2<b.x+b.w/2+gap&&a.x+a.w/2+gap>b.x-b.w/2&&a.y-a.h/2<b.y+b.h/2+gap&&a.y+a.h/2+gap>b.y-b.h/2;

export const labelWidth=(text,px=6.4)=>Math.ceil(text.length*px+8);

/** items: [{x,y,w,h}] wanted centres in pixels, most important first.
 * obstacles: [{x,y,w,h}] centres of boxes that must stay readable.
 * Returns one {x,y,w,h} per item, or null when no free place is nearby. */
export function placeLabels(items,{width,height,obstacles=[],gap=3}){
  const taken=obstacles.slice();
  return items.map(item=>{
    const {w,h}=item,stepX=w/2+gap,stepY=h+gap,options=[];
    for(let i=-4;i<=4;i++)for(let j=-9;j<=9;j++)options.push([i*stepX,j*stepY]);
    options.sort((a,b)=>Math.hypot(...a)-Math.hypot(...b));
    for(const [dx,dy] of options){
      const x=Math.max(w/2+4,Math.min(width-w/2-4,item.x+dx)),y=Math.max(h/2+4,Math.min(height-h/2-4,item.y+dy)),box={x,y,w,h};
      if(taken.some(other=>overlaps(box,other,gap)))continue;
      taken.push(box);return box;
    }
    return null;
  });
}
