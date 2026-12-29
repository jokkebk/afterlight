// Authored looks, not calibrated models of named physical displays.
export const PRESETS = {
  invaders: [
    {id:'ion', name:'Ion frontier', subtitle:'Cold moon / warm phosphor', tag:'01 · RGB ARCADE', persistence:.012, beamSpread:.7, exposure:1.12, sky:['#050e29','#24365a','#bb6479'], terrain:['#182942','#34506c','#6f92a1'], accent:'#7fffe0', hot:'#ffbe73', enemy:'#ee83b5', planet:'#749aa9', stars:100},
    {id:'amber', name:'Amber outpost', subtitle:'Desert dusk / lingering trails', tag:'02 · LONG AFTERGLOW', persistence:.032, beamSpread:.95, exposure:1.15, sky:['#160e24','#693049','#db895c'], terrain:['#382235','#78434d','#c08262'], accent:'#fff0b0', hot:'#ff9a4c', enemy:'#ffd283', planet:'#dd9e77', stars:65},
    {id:'mint', name:'Ghost sector', subtitle:'Emerald night / tight beam', tag:'03 · LOW PERSISTENCE', persistence:.004, beamSpread:.3, exposure:1.05, sky:['#020f19','#133c40','#4b8779'], terrain:['#102a36','#20524e','#4e8174'], accent:'#b5ffe0', hot:'#e8ffc6', enemy:'#83d6bb', planet:'#78a49b', stars:145}
  ],
  flyer: [
    {id:'sunset', name:'Copper horizon', subtitle:'Copper sky / violet mountains', tag:'01 · 16-BIT DAYDREAM', persistence:.01, beamSpread:.65, exposure:1.1, sky:['#18204b','#915278','#ffd29b'], terrain:['#353354','#625074','#af7391'], accent:'#8ff8e9', hot:'#ffe0a0', enemy:'#ff90a5', planet:'#ffd6a4', stars:35},
    {id:'glacier', name:'Glacier run', subtitle:'Ice blue / crisp fast motion', tag:'02 · SHARP RGB', persistence:.003, beamSpread:.2, exposure:1.05, sky:['#071c3c','#2d647e','#accccf'], terrain:['#153751','#366781','#73a1ac'], accent:'#a5ffff', hot:'#ffc775', enemy:'#fba989', planet:'#c7e7dc', stars:70},
    {id:'inferno', name:'Afterburn', subtitle:'Volcanic night / soft hot trails', tag:'03 · SOFT BEAM & TRAILS', persistence:.026, beamSpread:1, exposure:1.18, sky:['#130e2e','#592447','#e77359'], terrain:['#251d39','#562d4d','#a54c58'], accent:'#ffe0a2', hot:'#ff9559', enemy:'#ffbd85', planet:'#fbbb82', stars:120}
  ]
};
// Cabinet, phosphor and surface character are independent of the source palette.
const settings=[
 ['commodore-1702','rgb',.22,.20,.12,.7],['commodore-1702','rgb',.4,.34,.09,.45],['ibm-5153','rgb',.12,.08,-.08,.55],
 ['commodore-1702','rgb',.28,.24,.12,.65],['ibm-5153','rgb',.08,0,0,.75],['commodore-1702','rgb',.5,.42,.16,.3]
];
[...PRESETS.invaders,...PRESETS.flyer].forEach((p,i)=>{
 const [monitor,phosphor,texture,roll,speed,room]=settings[i];Object.assign(p,{monitor,phosphor,texture,roll,speed,room});
});
PRESETS.invaders.push(
 {...PRESETS.invaders[2],id:'green-room',name:'Green room',subtitle:'1970s terminal / rolling green light',tag:'GREEN PHOSPHOR',monitor:'ibm-5153',phosphor:'green',persistence:.038,beamSpread:.8,exposure:1.25,texture:.55,roll:.45,speed:.1,room:.25},
 {...PRESETS.invaders[1],id:'amber-archive',name:'Amber archive',subtitle:'Warm mono / long luminous trails',tag:'AMBER PHOSPHOR',monitor:'ibm-5153',phosphor:'amber',persistence:.04,beamSpread:.9,exposure:1.3,texture:.42,roll:.32,speed:-.08,room:.38}
);
PRESETS.flyer.push(
 {...PRESETS.flyer[0],id:'living-room',name:'Living room',subtitle:'Soft color / restless old tube',tag:'1980s HOME COMPUTER',monitor:'commodore-1702',persistence:.032,beamSpread:1,exposure:1.2,texture:.65,roll:.48,speed:.14,room:.4},
 {...PRESETS.flyer[1],id:'paperwhite',name:'Paperwhite',subtitle:'Silver-white phosphor / quiet glow',tag:'MONO WORKSTATION',monitor:'ibm-5153',phosphor:'white',persistence:.014,beamSpread:.35,exposure:1.1,texture:.24,roll:.12,speed:.06,room:.65}
);
export const GAMES = {
  invaders: {title:'STARWARD', subtitle:'The last lights on the moon.', genre:'FIXED-SCREEN DEFENSE', number:'01', description:'Break the formation. Guard the colony. Three waves stand between you and a quiet sky.', controls:'← → / A D move · Space fire · X nova · P pause'},
  flyer: {title:'SUNSKIMMER', subtitle:'Just beyond the edge of night.', genre:'SIDE-SCROLLING SHOOTER', number:'02', description:'Fly low through a forgotten world. Dodge the raiders, collect upgrades and bring down the carrier.', controls:'↑ ↓ ← → / WASD fly · Space fire · X nova · P pause'}
};
