import {mcstasParameters as p} from './mcstasSnapshot.js';
/** Metres, radians internally. Values marked currentSimulation are read from
 * solutions/full_instrument/full_instrument.instr in the parent project. */
export const provenance={
  manuscript:'AIP_template_fantastic_design/aiptemplate_fantastic_design.tex (full project-owner manuscript supplied in this checkout).',
  confirmedDesign:'Project manuscript: FANTASTIC is an indirect-geometry TOF design for the ICONE high-resolution target station.',
  currentSimulation:'../solutions/full_instrument/full_instrument.instr (generated McStas full-bank model, 2026-10-11)',
  reference:'Values supplied in the project brief; not present in the checked-in full-bank McStas geometry.',
  illustrative:'Educational rendering or transmission model; not verified hardware.'
};
const shared={
  source:{frequencyHz:p.source_frequency,pulseLengthS:p.pulse_length,moderatorTauS:p.moderator_tau,moderatorN:p.moderator_n,emissionWindowS:[0,p.source_t_max],bandA:[p.lambda_min,p.lambda_max],widthM:p.source_xwidth,heightM:p.source_yheight},
  guide:{lengthM:p.guide_length,sourceGapM:p.d_source_guide,sampleGapM:p.d_guide_sample,midWidthM:p.guide_xwidth,midHeightM:p.guide_yheight,linxM:p.linx,linyM:p.liny,loutxM:p.loutx,loutyM:p.louty,dimensionsAt:'mid',profile:'ellipse',supermirrorM:p.guide_supermirror_m,gravity:true},
  sample:{radiusM:p.sample_radius,heightM:p.sample_height,rotationYRad:0,shape:'cylinder'},
  sampleEnvironment:null,
  analyser:{count:p.analyser_count,stepRad:p.analyser_step_deg*Math.PI/180,channelAnglesRad:p.analyser_angles_deg.map(a=>a*Math.PI/180),dSpacingA:p.analyser_d,mosaicArcmin:p.analyser_mosaic_h,columns:p.analyser_NH,rows:p.analyser_NV,gapM:p.analyser_gap},
  detector:{pairCombinedWidthM:p.detector_x,pairGapM:.0002,armVerticalSeparationM:p.analyser_detector_distance,activeLengthM:p.detector_y,tubesPerChannel:2,illustrativeTargetInsetM:.00025},
  choppers:[],
  filters:null,
  collimation:null,
  tof:{effectiveL1M:null,pulseReferenceOffsetS:0,status:'adjustable reconstruction correction'},
  visualization:{status:'illustrative',sourceDepthM:.08,guideRailRadiusM:.008,backgroundFloorY:-.82,supportHeightM:.75,supportRadiusM:.025,sampleHaloRadiusM:.06,analyserPlateThicknessM:.003,segmentThicknessM:.0008,collimatorThicknessM:.001}
};
export const profiles={
  research:{
    id:'research',name:'Research Design — ICONE/FANTASTIC',status:'paperDesign',
    source:{frequencyHz:50,pulseLengthS:.0004,moderatorTauS:p.moderator_tau,moderatorN:p.moderator_n,emissionWindowS:[0,.004],bandA:[1,6],widthM:.042,heightM:.030,station:'ICONE HR',thermalRingWidthM:.015},
    guide:{...shared.guide,lengthM:35,sourceGapM:.5,sampleGapM:1.5,midWidthM:.12,midHeightM:.12,supermirrorM:[1.2,4],linxM:.6114,linyM:1.0463,loutxM:1.6825,loutyM:1.9453,dimensionsAt:'mid',profile:'ellipse',sections:14,misalignmentLimitM:.0002,status:'literature manuscript'},
    sample:{...shared.sample,radiusM:.01,heightM:.02,translationsM:[.02,.02,.02],rotationRangeDeg:360,fineGoniometersDeg:5,accessDiameterM:.05,status:'proposed equipment'},
    sampleEnvironment:{selected:'magnet',status:'proposed equipment; conceptual mesh without engineering CAD',standardRangeK:[1.5,300],dilutionMinimumK:.03,furnaceMaximumK:800,
      magnet:{fieldT:10,boreM:.05,homogeneityPercent:2,homogeneityDiameterM:.01,horizontalAcceptanceDeg:120,verticalAcceptanceDeg:25}},
    analyser:{...shared.analyser,count:30,startRad:0,stepRad:4*Math.PI/180,channelAnglesRad:Array.from({length:30},(_,i)=>i*4*Math.PI/180),radiusM:.868,finalWavelengthA:4.2,dSpacingA:3.355,widthM:.03,heightM:.07,columns:7,rows:3,focusHorizontal:false,focusVertical:true,bankOffsetRad:0,mechanicalArcDeg:120,effectiveCoverageDeg:60,maxRailOffsetDeg:40,positioningEnvelopeDeg:160,fixedCurvatureDesignWavelengthA:4.2,status:'user-specified 70 × 30 mm flat analyser; remaining values from literature manuscript'},
    detector:{...shared.detector,pairCombinedWidthM:.076,pairGapM:.001,armVerticalSeparationM:.5,activeLengthM:.56,tubeDiameterM:.038,tubesPerChannel:2,status:'literature manuscript; exact support transform unavailable'},
    choppers:[
      {id:'PSC',sourceDistanceM:2,radiusM:.25,frequencyHz:50,phaseDeg:0,openingDeg:140,openingsDeg:[14,140],frequencyRangeHz:[50,300],role:'pulse shaping'},
      {id:'AOC',sourceDistanceM:2.05,radiusM:.25,frequencyHz:50,phaseDeg:0,openingDeg:40,role:'anti-frame overlap'},
      {id:'BC',sourceDistanceM:19,radiusM:.25,frequencyHz:50,phaseDeg:0,openingDeg:120,role:'bandwidth selection'}
    ],
    filters:{kind:'Be or HOPG harmonic filter',radiusM:.534,widthM:.03,heightM:.07,transmission:{centerA:3.96,softnessA:.16,max:.69},status:'manuscript geometry; live curve illustrative unless paper figure is open'},
    collimation:{kind:'radial and detector',innerRadiusM:.3,outerRadiusM:.8,innerOpeningM:.0246,outerOpeningM:.0292,widthM:.0246,heightM:.07,coating:'1 mm ¹⁰B₄C on aluminium',status:'literature manuscript'},
    tof:{...shared.tof},visualization:{...shared.visualization}
  },
  current:{
    id:'current',name:'Checked-in full-bank McStas model',status:'currentSimulation',
    source:{...shared.source},guide:{...shared.guide},sample:{...shared.sample},sampleEnvironment:null,
    analyser:{...shared.analyser,startRad:p.analyser_start_deg*Math.PI/180,radiusM:p.d_sample_analyser,finalWavelengthA:p.lambda_f,widthM:p.analyser_width,heightM:p.analyser_height,focusHorizontal:true,focusVertical:true,bankOffsetRad:p.offset*Math.PI/180},
    detector:{...shared.detector},choppers:[],filters:null,collimation:null,tof:{...shared.tof},visualization:{...shared.visualization}
  },
  reference:{
    id:'reference',name:'Brief reference geometry',status:'reference',
    source:{...shared.source},guide:{...shared.guide},sample:{...shared.sample},sampleEnvironment:null,
    analyser:{...shared.analyser,count:30,startRad:20*Math.PI/180,stepRad:4*Math.PI/180,channelAnglesRad:Array.from({length:30},(_,i)=>(20+4*i)*Math.PI/180),radiusM:.868,finalWavelengthA:4.2,widthM:.07,heightM:.03,columns:7,rows:3,focusHorizontal:true,focusVertical:true,bankOffsetRad:0},
    detector:{...shared.detector,activeLengthM:.4},
    choppers:[],
    filters:{kind:'Beryllium (illustrative transmission)',radiusM:.534,widthM:.03,heightM:.07,transmission:{centerA:3.3,softnessA:.28,max:.9},status:'reference/illustrative'},
    collimation:null,tof:{...shared.tof},visualization:{...shared.visualization}
  }
};
export const teachingChoppers=[
  {id:'PSC',sourceDistanceM:2.12,radiusM:.25,frequencyHz:50,phaseDeg:0,openingDeg:36,status:'separate teaching model; phase/slot illustrative'},
  {id:'BC',sourceDistanceM:12.16,radiusM:.25,frequencyHz:50,phaseDeg:0,openingDeg:120,status:'separate teaching model; phase/frequency illustrative'}
];
export const moderatorStations={
  HR:{name:'ICONE high-resolution source station',frequencyHz:50,pulseLengthS:.0004,context:'FANTASTIC location'},
  HF:{name:'ICONE high-flux source station',frequencyHz:20,pulseLengthS:.002,context:'facility comparison; not FANTASTIC high-flux PSC mode'}
};
export const defaultProfile='current';
export const sourcePosition=g=>({x:0,y:0,z:-(g.guide.sourceGapM+g.guide.lengthM+g.guide.sampleGapM)});
export const guideBounds=g=>({entranceZ:sourcePosition(g).z+g.guide.sourceGapM,exitZ:-g.guide.sampleGapM});
export const nominalL1=g=>g.guide.sourceGapM+g.guide.lengthM+g.guide.sampleGapM;
export const emissionCenterS=g=>g.source.pulseLengthS/2+g.source.moderatorTauS*(g.source.moderatorN+1)/g.source.moderatorN;
