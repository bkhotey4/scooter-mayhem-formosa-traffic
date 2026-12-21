import * as T from 'three';
import {randomSequence,texture,batches,halo} from './NightCity.js';
import {rainLight} from './RainLight.js';
import {carts} from './MarketBlock.js';

// A compact street set. Everything but the doors, signage and actors is
// instanced. Foreground cables and canopies drop away behind the camera.
export function bazaar(renderer,streetMap){
  const world=new T.Scene(),camera=new T.PerspectiveCamera(53,1,.07,165);
  world.background=new T.Color(0x362658);world.fog=new T.FogExp2(0x443361,.025);
  world.add(new T.HemisphereLight(0xd4d9ff,0xffb699,1.58));
  const key=new T.DirectionalLight(0xffdfba,1.85);
  key.position.set(6,10,5);world.add(key);
  const rim=new T.DirectionalLight(0xa8faff,2.1);
  rim.position.set(-4,4,-8);world.add(rim);
  for(const [x,y,z,color,power] of [[-3,3,1,0xff612f,32],[4.6,2.8,-3,0x37ffe3,35],[1,4,-12,0xff415c,42]]){
    const light=new T.PointLight(color,power,10);light.position.set(x,y,z);world.add(light);
  }
  const surface=new T.Group();world.add(surface);
  const road=new T.MeshLambertMaterial({map:streetMap,color:0x413849,side:T.DoubleSide});
  const paving=new T.Mesh(new T.PlaneGeometry(40,65).rotateX(-Math.PI/2),road);
  const uv=paving.geometry.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*9,uv.getY(i)*15);
  paving.position.z=-12;surface.add(paving);
  const mirror=rainLight(renderer,road,paving),rand=randomSequence(841),fade=halo();
  const matte=new T.MeshLambertMaterial(),lit=new T.MeshBasicMaterial();
  const globe=new T.SphereGeometry(.5,14,10),cyl=new T.CylinderGeometry(.5,.5,1,12),plane=new T.PlaneGeometry();
  const shade=[],signs=new Map();let b=batches(world);
  function sign(x,y,z,w,h,text,bg='#992031',fg='#fff4c7',yaw=0,sub=''){
    const id=[text,bg,fg,sub].join('/');
    if(!signs.has(id)){
      const vertical=w<h;
      const tex=texture(vertical?160:768,vertical?640:168,(ctx,W,H)=>{
        ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
        ctx.strokeStyle=fg;ctx.lineWidth=4;ctx.strokeRect(6,6,W-12,H-12);
        ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=fg;
        ctx.shadowBlur=10;ctx.shadowColor=fg;ctx.font='900 '+(vertical?105:sub?96:113)+'px "Microsoft JhengHei",sans-serif';
        if(vertical)Array.from(text).forEach((s,i)=>ctx.fillText(s,W/2,25+(H-50)*(i+.5)/text.length));
        else ctx.fillText(text,W/2,sub?64:88,W-40);
        if(sub){ctx.font='bold 26px monospace';ctx.fillText(sub,W/2,134);}
      });
      signs.set(id,new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}));
    }
    b.add(signs.get(id),x,y,z,w,h,1,0xffffff,yaw,plane);
  }
  function light(parent,x,y,z,size,color,opacity=.36){
    const s=new T.Sprite(new T.SpriteMaterial({map:fade,color,opacity,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
    s.scale.setScalar(size);s.position.set(x,y,z);parent.add(s);
  }
  function lantern(group,batch,x,y,z,w=.48){
    batch.add(lit,x,y,z,w,w*1.22,w,0xff5331,0,globe);
    for(const s of [-1,1]){
      batch.add(lit,x,y+s*w*.52,z,w*.54,w*.1,w*.54,0xffb734,0,cyl);
      batch.add(matte,x,y+s*w*.625,z,w*.42,w*.11,w*.42,0x6c231b,0,cyl);
    }
    batch.add(lit,x,y-w*.84,z,w*.095,w*.38,w*.095,0xff9c37,0,cyl);
    light(group,x,y,z+.2,w*4.5,0xff5525,.54);
  }
  for(const z of [2,-6,-13,-20,-25]){
    const group=new T.Group(),row=batches(group);world.add(group);shade.push({group,z});
    for(let i=-6;i<=6;i++){
      const h=4.82+i*i*.031;
      row.add(matte,i,h,z,1.05,.035,.034,0x242238,0,undefined,i*.062);
      row.add(lit,i,h-.065,z,.073,.13,.073,0xffec8f,0,globe);
      if(i%2===0){
        row.add(matte,i,h-.22,z,.025,.37,.025,0x392431);
        lantern(group,row,i,h-.63,z);
      }
    }
    row.finish();
  }
  // Mixed-use buildings, grilles, illuminated rooms, compressors and light boxes.
  const shops=['阿福藥局','金城銀樓','手工水餃','美美髮廊','正宗滷味','台灣茶行','阿春剉冰','美都旅社'];
  const palette=['#aa2137','#125657','#29304d','#9e3168'];
  for(const s of [-1,1]){
    for(let i=0;i<9;i++){
      const z=10-5.35*i,h=9+Math.floor(rand()*4)*3;
      b.add(matte,s*12.4,h/2,z,6.2,h,5.32,[0x675568,0x544b52,0x5e6471,0x875951][i%4]);
      for(let j=4.85;j<h;j+=3.04){
        b.add(matte,s*9.06,j-1.12,z,.81,.18,5.3,0x453953);
        for(const dz of [-1.22,1.22]){
          const color=rand()>.5?0x31334a:rand()>.45?0xffb067:0x79babc;
          b.add(lit,s*9.28,j,z+dz,.09,1.57,1.72,color);
          for(const q of [-1,0,1])b.add(matte,s*9.19,j,z+dz+q*.85,.13,1.67,.095,0x3d3749);
          b.add(matte,s*9.03,j-.78,z+dz,.49,.59,.83,0xb39da0);
          for(let a=0;a<4;a++)b.add(matte,s*8.77,j-.93+a*.09,z+dz,.055,.042,.7,0x534b5b);
        }
      }
      if(i%2===0||i===3){
        const n=(i+(s<0?2:0))%8,zz=z-1.9;
        b.add(matte,s*7.65,6.5,zz,1.03,4.28,.48,0x382337);
        sign(s*7.65,6.5,zz+.25,.96,4.2,shops[n],palette[n%4],n%2?'#92ffdf':'#ffe2a5');
      }
    }
    for(let i=0;i<14;i++)b.add(matte,s*(10+rand()*24),6,-30-rand()*20,5,12+rand()*34,5,0x35314b);
    for(let i=0;i<32;i++){
      const z=8-i*1.1;
      b.add(matte,s*5.48,.008,z,.49,.014,1.04,0x504b52);
      for(let j=0;j<8;j++)b.add(matte,s*5.48,.023,z-.44+j*.126,.37,.02,.045,0x232431);
    }
    b.add(lit,s*5.15,.018,-14,.068,.01,24,0xb33843);
  }
  // Temple, with three layered eaves and upturned ceramic tips.
  for(let i=0;i<5;i++)b.add(matte,0,i*.175,-28.5-i*.46,18,.29,2.65,0x837784);
  b.add(matte,0,3.55,-32,16,6,4,0xa22f28);
  for(let i=-3;i<=3;i++){
    const x=i*2.24;
    b.add(matte,x,3,-29.55,.42,5.1,.42,0xbc2b24,0,cyl);
    for(const y of [1.13,4.87])b.add(lit,x,y,-29.55,.58,.25,.58,0xffac43,0,cyl);
    lantern(world,b,x+1.04,3.99,-29,.61);
  }
  for(let j=0;j<3;j++){
    const n=16-j*4;
    for(let i=-n;i<=n;i++){
      const up=Math.max(0,Math.abs(i)-n+4)**2*.069,y=5+j*1.68+up;
      b.add(matte,i*.54,y,-30,.59,.9,5.65,0x135a59);
      for(const t of [-1,1])b.add(lit,i*.54,y+t*.44,-27.15,.58,.092,.15,0xffa631);
      b.add(matte,i*.54,y+.75,-31,.56,.73,3.5,0xb23c2b);
    }
  }
  sign(0,4.1,-27.44,3.25,1.03,'天福宮','#44202a','#ffbf55');
  for(const s of [-1,1]){
    b.add(matte,s*5.64,2.8,-9,.36,5.6,.36,0xb42a26,0,cyl);
    b.add(lit,s*5.64,2.1,-9,.073,4,.4,0xffad48);
  }
  b.add(matte,0,5.27,-9,12.6,1.55,.45,0x842437);
  sign(0,5.27,-8.72,8,1.49,'廟 口 夜 市','#981c32','#ffe683',0,'M I A O K O U    •    N I G H T   M A R K E T');
  for(const x of [-5.6,-4.6,4.6,5.6])lantern(world,b,x,5.15,-8.55,.69);
  for(const y of [4.52,6.02])b.add(lit,0,y,-8.74,12.8,.077,.088,0xffcc56);
  for(const c of carts){
    const {x,z}=c;
    b.add(matte,x,.5,z,2.09,.86,1.44,0x704035);
    for(const y of [.28,.54,.8])b.add(matte,x,y,z,2.12,.054,1.49,0xb57c53);
    for(let n=0;n<32;n++)b.add(matte,x-.87+(n%8)*.246,1,z-.48+Math.floor(n/8)*.31,.24,.235,.24,n<16?0xff9b27:0xace561,0,globe);
    sign(x,.6,z+.758,1.34,.44,'柳丁 一斤40','#d43827');
  }
  const food=['大腸包小腸','手打檸檬','炭烤玉米','現炸地瓜球','蚵仔煎','鹽酥雞','涼麵','胡椒餅'];
  for(const s of [-1,1])for(const [i,z] of [4.36,-9.8,-14.6,-19.4,-24.2].entries()){
    const x=s*6.97,n=(i+(s>0?3:0))%8;
    b.add(matte,x,.55,z,2.37,1.05,4.13,0x86292a);
    b.add(matte,x,1.1,z,2.43,.12,4.28,0xe5b570);
    for(const dz of [-1.96,1.96])b.add(matte,x-s,1.73,z+dz,.085,2.86,.085,0x545460);
    for(let a=0;a<13;a++)b.add(matte,x,3.1,z-2+a/3,3.36,.3,.34,a%3?0xbb2935:0xfae5be,0,undefined,s*.091);
    b.add(lit,x-s,2.29,z,.068,.091,3.8,0xffdf9c);
    sign(x-s*1.31,2.76,z,4.21,.67,food[n],palette[n%4],'#fff4b9',-s*1.14);
    sign(x,.58,z+2.1,2.15,.63,food[n],palette[n%4]);
    lantern(world,b,x-s*1.12,2.01,z+1.76,.34);
    for(let j=0;j<6;j++){
      b.add(matte,x-s*.65,1.22,z-1.46+j*.55,.81,.12,.45,0xcecac1);
      for(let m=0;m<4;m++)b.add(matte,x-s*.91+.16*m,1.35,z-1.46+j*.55,.131,.107,.388,[0xed9848,0x9a4822,0xe1b83a][j%3],0,cyl);
    }
  }
  b.finish();
  // Hide the foreground block after the camera passes the rear wall.
  const front=new T.Group();world.add(front);b=batches(front);
  // Open corner shop with a low counter and refrigerated drinks.
  b.add(matte,6.07,.011,-3.55,6.09,.043,6.18,0xb7b7aa);
  for(let i=0;i<10;i++)for(let j=0;j<10;j++)b.add(matte,3.38+i*.59,.04,-.841-j*.59,.573,.022,.573,(i+j)%2?0xadbcb7:0xded9cc);
  b.add(matte,6,1.96,-6.68,6.02,4,.32,0x48786b);
  b.add(matte,8.98,1.67,-3.45,.21,3.39,6.3,0x869792);
  b.add(matte,4.27,.523,-4.99,2.17,1.03,.83,0x267565);
  b.add(matte,4.27,1.07,-4.99,2.28,.088,.92,0xfff2c8);
  b.add(matte,4.85,1.311,-4.99,.58,.39,.21,0x282b39);
  sign(4.24,.62,-4.56,1.8,.53,'結 帳 處','#08634e');
  sign(6,3.27,-6.46,5.85,.96,'好 鄰 居 商 店','#175851','#8dffe6',0,'OPEN 24 HRS   /   24 小時營業');
  for(let i=0;i<3;i++){
    const x=5.99+i*1.02;
    b.add(matte,x,1.32,-6.43,1,2.57,.51,0x243a43);
    for(const s of [-1,1])b.add(lit,x+s*.469,1.34,-6.047,.038,2.52,.054,0xa1fdf3);
    for(let j=0;j<6;j++){
      b.add(matte,x,.24+.39*j,-6.22,.92,.045,.45,0xe5e5cf);
      for(let a=0;a<5;a++){
        const xx=x-.337+.17*a,y=.404+.39*j;
        b.add(lit,xx,y,-6.17,.135,.257,.14,[0xc95933,0xffab3f,0x219b75,0x90c6cf][(i+j)%4],0,cyl);
        b.add(matte,xx,y+.15,-6.17,.08,.067,.08,0xe6e2ce,0,cyl);
        b.add(matte,xx,y,-6.17,.143,.054,.145,0xffe4b8,0,cyl);
      }
    }
  }
  light(front,6.8,2.7,-5.8,5,0x00ffe5,.26);
  for(const x of [3.11,8.79])b.add(matte,x,1.72,-.55,.14,3.4,.14,0x285d59);
  const awning=new T.Group(),stripes=batches(awning);
  world.add(awning);shade.push({group:awning,z:-.55});
  for(const [j,color] of [0x00c693,0xfff6d9,0xffb338].entries())stripes.add(lit,6,3.1+j*.13,-.55,5.97,.126,.11,color);
  stripes.finish();
  // Boxing club at the opposite corner. The apron opens onto the street.
  b.add(matte,-5.79,2,-6.5,6.27,4,.42,0x322535);
  sign(-5.5,3.06,-6.25,5.6,1.05,'龍 虎 拳 館','#551329','#ffdc89',0,'LONG HU   /   BOXING CLUB');
  for(let i=0;i<2;i++){
    const x=-6.31+i*2.1;
    b.add(matte,x,1.63,-5.65,.54,1.44,.54,0xa51f3a,0,cyl);
    b.add(matte,x,1.73,-5.65,.558,.36,.558,0x202336,0,cyl);
    b.add(matte,x,2.54,-5.65,.042,.67,.042,0xccc1b8);
  }
  for(let i=0;i<4;i++)b.add(matte,-5.71,.39+.264*i,-4.62,5.4,.05,.047,i%2?0xe9e1bb:0xa4313a);
  b.add(matte,-5.7,1,-4.64,.18,2,.18,0x335172);
  for(let i=0;i<4;i++)b.add(matte,4.28+i*.18,.022,-1.53,.09,.02,.98,0xd99545);
  b.finish();
  const mat=new T.Mesh(new T.PlaneGeometry(5.4,4.14).rotateX(-Math.PI/2),
    new T.MeshLambertMaterial({map:texture(512,384,(c,w,h)=>{
      c.fillStyle='#1b4555';c.fillRect(0,0,w,h);c.lineWidth=5;c.strokeStyle='#dda756';c.strokeRect(9,9,w-18,h-18);
      c.beginPath();c.arc(256,192,107,0,Math.PI*2);c.stroke();c.fillStyle='#e9bf6b';c.font='900 64px serif';c.textAlign='center';c.fillText('龍 虎',256,217);
    })}));
  mat.position.set(-4.97,.065,-2.3);world.add(mat);
  return {world,camera,render(cheap,behind){
    front.visible=mat.visible=!behind;
    for(const {group,z} of shade)group.visible=z<camera.position.z-3.85;
    awning.visible=front.visible&&camera.position.z>4.5;
    mirror(world,camera,surface,!cheap);
    renderer.render(world,camera);
  }};
}
