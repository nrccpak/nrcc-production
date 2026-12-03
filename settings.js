/* =====================================================================
   NRCC PRODUCTION DASHBOARD — SETTINGS
   Change cards, breakdowns, recipes and themes here. app.js does the rest.
   ===================================================================== */
const SUPABASE_URL = 'https://tlxljdgkimbcilvhoeji.supabase.co';
const SUPABASE_KEY = 'sb_publishable_ZlFm2ADrcnUO0BKDq6qCiA_L0L-Wn8v';   // public key; data is protected by login + viewer list

/* Metrics built from field_ids (Supabase production.field_map).
   sum   → adds fields; period value = sum of days
   last  → closing value (stocks, YTD); period value = last reported day
   ratio → num / den × scale over the period
   expr  → fn(get) per day; period value = sum of days
   lower:true → a fall is good (fuel, heat, rejects)                        */
const METRICS = {
  rm1:{label:'Raw meal · line 1',unit:'t',type:'sum',f:['rm1_rawmeal_opc_t','rm1_rawmeal_src_t','rm1_rawmeal_csa_t','rm1_rawmeal_owc_t']},
  rm1_h:{label:'Raw mill 1 hours',unit:'h',type:'sum',f:['rm1_run_opc_h','rm1_run_src_h','rm1_run_owc_h']},
  rm1_tph:{label:'Raw mill 1 rate',unit:'t/h',type:'ratio',num:'rm1',den:'rm1_h',scale:1,dp:1},
  rm2:{label:'White raw meal · line 2',unit:'t',type:'sum',f:['rm2_rawmeal_white_t']},
  rm2_h:{label:'Raw mill 2 hours',unit:'h',type:'sum',f:['rm2_run_white_h','rm2_run_grey_h']},
  rm2_hw:{label:'Raw mill 2 hours on white raw meal',unit:'h',type:'sum',f:['rm2_run_white_h']},
  rm2_tph:{label:'Raw mill 2 rate',unit:'t/h',type:'ratio',num:'rm2',den:'rm2_hw',scale:1,dp:1},   // white raw meal / white hours
  k1:{label:'Grey clinker · kiln 1',unit:'t',type:'sum',f:['kiln1_clinker_opc_t','kiln1_clinker_src_t','kiln1_clinker_csa_t','kiln1_clinker_owc_t']},
  k1_h:{label:'Kiln 1 hours',unit:'h',type:'sum',f:['kiln1_run_opc_h','kiln1_run_src_h','kiln1_run_owc_h']},
  k1_tph:{label:'Kiln 1 rate',unit:'t/h',type:'ratio',num:'k1',den:'k1_h',scale:1,dp:1},
  k1_q:{label:'Kiln 1 heat input',unit:'Gcal',type:'expr',fn:g=>{const h=g('kiln1_hfo_t');return h==null?null:h*(g('cv_hfo_kcal_kg')||9650)/1000;}},
  k1_heat:{label:'Kiln 1 heat consumption',unit:'kcal/kg',type:'ratio',num:'k1_q',den:'k1',scale:1000,dp:0,lower:true},
  k1_rm:{label:'Kiln 1 raw meal feed',unit:'t',type:'sum',f:['kiln1_rawmeal_cons_opc_t','kiln1_rawmeal_cons_src_t','kiln1_rawmeal_cons_csa_t','kiln1_rawmeal_cons_owc_t']},
  k1_fac:{label:'Kiln 1 raw meal factor',unit:'',type:'ratio',num:'k1_rm',den:'k1',scale:1,dp:3},
  k2:{label:'Good white clinker · kiln 2',unit:'t',type:'sum',f:['kiln2_clinker_wcem1_t','kiln2_clinker_wcem2_t']},
  k2_all:{label:'Kiln 2 output incl. rejected',unit:'t',type:'sum',f:['kiln2_clinker_wcem1_t','kiln2_clinker_wcem2_t','kiln2_clinker_rejected_t']},
  k2_rej:{label:'Rejected white clinker',unit:'t',type:'sum',f:['kiln2_clinker_rejected_t'],lower:true},
  k2_h:{label:'Kiln 2 hours',unit:'h',type:'sum',f:['kiln2_run_white_h','kiln2_run_qlime_h']},
  k2_hw:{label:'Kiln 2 hours on white clinker',unit:'h',type:'sum',f:['kiln2_run_white_h']},
  k2_tph:{label:'Kiln 2 rate',unit:'t/h',type:'ratio',num:'k2_all',den:'k2_hw',scale:1,dp:1},   // as the report: white clinker incl. rejected / white hours
  k2_q:{label:'Kiln 2 heat input',unit:'Gcal',type:'expr',fn:g=>{const h=g('kiln2_hfo_t');return h==null?null:h*9650/1000;}},
  k2_heat:{label:'Kiln 2 heat consumption',unit:'kcal/kg',type:'ratio',num:'k2_q',den:'k2_all',scale:1000,dp:0,lower:true},
  k2_rm:{label:'Kiln 2 raw meal feed',unit:'t',type:'sum',f:['kiln2_rawmeal_cons_t']},
  k2_fac:{label:'Kiln 2 raw meal factor',unit:'',type:'ratio',num:'k2_rm',den:'k2_all',scale:1,dp:3},
  // cement by product
  c_opc:{label:'OPC',unit:'t',type:'sum',f:['cm1_cement_opc_t','cm2_cement_opc_t']},
  c_src:{label:'SRC',unit:'t',type:'sum',f:['cm1_cement_src_t','cm2_cement_src_t']},
  c_w1:{label:'White CEM I',unit:'t',type:'sum',f:['cm1_cement_wcem1_t','cm2_cement_wcem1_t']},
  c_w2:{label:'White CEM II',unit:'t',type:'sum',f:['cm1_cement_wcem2_t']},
  c_w325:{label:'White CEM II 32.5N',unit:'t',type:'sum',f:['cm1_cement_wcem2_325n_t']},
  c_owc:{label:'Oil well cement',unit:'t',type:'sum',f:['cm1_cement_owc_t','cm2_cement_owc_t']},
  c_fine:{label:'Fine cement',unit:'t',type:'sum',f:['cm1_cement_fine_t','cm2_cement_fine_t']},
  c_pozz:{label:'Pozzolana',unit:'t',type:'sum',f:['cm2_cement_pozz_t']},
  cem_grey:{label:'Grey cement',unit:'t',type:'sum',f:['cm1_cement_opc_t','cm2_cement_opc_t','cm1_cement_src_t','cm2_cement_src_t','cm1_cement_owc_t','cm2_cement_owc_t','cm1_cement_fine_t','cm2_cement_fine_t','cm2_cement_pozz_t']},
  cem_white:{label:'White cement',unit:'t',type:'sum',f:['cm1_cement_wcem1_t','cm2_cement_wcem1_t','cm1_cement_wcem2_t','cm1_cement_wcem2_325n_t']},
  cem:{label:'Cement produced',unit:'t',type:'sum',f:['cm1_cement_opc_t','cm2_cement_opc_t','cm1_cement_src_t','cm2_cement_src_t','cm1_cement_owc_t','cm2_cement_owc_t','cm1_cement_fine_t','cm2_cement_fine_t','cm2_cement_pozz_t','cm1_cement_wcem1_t','cm2_cement_wcem1_t','cm1_cement_wcem2_t','cm1_cement_wcem2_325n_t']},
  cm1_out:{label:'Cement mill 1 output',unit:'t',type:'sum',f:['cm1_cement_opc_t','cm1_cement_src_t','cm1_cement_wcem1_t','cm1_cement_wcem2_t','cm1_cement_wcem2_325n_t','cm1_cement_owc_t','cm1_cement_fine_t']},
  cm2_out:{label:'Cement mill 2 output',unit:'t',type:'sum',f:['cm2_cement_opc_t','cm2_cement_src_t','cm2_cement_wcem1_t','cm2_cement_owc_t','cm2_cement_fine_t','cm2_cement_pozz_t']},
  cm1_h:{label:'Cement mill 1 hours',unit:'h',type:'sum',f:['cm1_run_opc_h','cm1_run_src_h','cm1_run_wcem1_h','cm1_run_wcem2_h','cm1_run_owc_h','cm1_run_wcem2_325_h']},
  cm2_h:{label:'Cement mill 2 hours',unit:'h',type:'sum',f:['cm2_run_opc_h','cm2_run_src_h','cm2_run_wcem1_h','cm2_run_wcem2_h','cm2_run_owc_h','cm2_run_fine_h','cm2_run_pozz_h']},
  cm1_tph:{label:'Cement mill 1 rate',unit:'t/h',type:'ratio',num:'cm1_out',den:'cm1_h',scale:1,dp:1},
  cm2_tph:{label:'Cement mill 2 rate',unit:'t/h',type:'ratio',num:'cm2_out',den:'cm2_h',scale:1,dp:1},
  mill_clk:{label:'Clinker ground in mills',unit:'t',type:'sum',f:['recipe_cm1_opc_clinker_t','recipe_cm2_opc_clinker_t','recipe_cm1_src_clinker_t','recipe_cm2_src_clinker_t','recipe_cm1_wcem1_clinker_t','recipe_cm1_wcem2_clinker_t','recipe_cm1_wcem2_325n_clinker_t','recipe_cm2_owc_clinker_t','recipe_cmx_fine_clinker_t']},
  mill_gyp:{label:'Gypsum used',unit:'t',type:'sum',f:['recipe_cm1_opc_gypsum_t','recipe_cm2_opc_gypsum_t','recipe_cm1_src_gypsum_t','recipe_cm2_src_gypsum_t','recipe_cm1_wcem1_gypsum_t','recipe_cm1_wcem2_gypsum_t','recipe_cm1_wcem2_325n_gypsum_t','recipe_cm2_owc_gypsum_t','recipe_cmx_fine_gypsum_t']},
  mill_ls:{label:'HG limestone used',unit:'t',type:'sum',f:['recipe_cm1_opc_hg_limestone_t','recipe_cm2_opc_hg_limestone_t','recipe_cm1_src_hg_limestone_t','recipe_cm2_src_hg_limestone_t','recipe_cm1_wcem1_hg_limestone_t','recipe_cm1_wcem2_hg_limestone_t','recipe_cm1_wcem2_325n_hg_limestone_t','recipe_cm2_owc_hg_limestone_t','recipe_cmx_fine_hg_limestone_t','recipe_cmx_fine_hg_limestone_2_t']},
  mill_pz:{label:'Pozzolana used',unit:'t',type:'sum',f:['recipe_cm2_opc_pozzolana_t','recipe_cmx_pozz_pozzolana_t']},
  // dispatch
  d_opc:{label:'OPC clinker dispatched',unit:'t',type:'sum',f:['opc_clinker_export_t']},
  d_src:{label:'SRC clinker dispatched',unit:'t',type:'sum',f:['src_clinker_export_t']},
  d_white:{label:'White clinker dispatched',unit:'t',type:'sum',f:['white_clinker_export_t']},
  disp:{label:'Clinker dispatched',unit:'t',type:'sum',f:['opc_clinker_export_t','src_clinker_export_t','white_clinker_export_t']},
  // fuel
  hfo:{label:'HFO burnt',unit:'t',type:'sum',f:['kiln1_hfo_t','kiln2_hfo_t'],lower:true},
  hfo1:{label:'Kiln 1 HFO',unit:'t',type:'sum',f:['kiln1_hfo_t'],lower:true},
  hfo1_k:{label:'Kiln 1 HFO · burner',unit:'t',type:'sum',f:['kiln1_hfo_kiln_t'],lower:true},
  hfo1_pc:{label:'Kiln 1 HFO · precalciner',unit:'t',type:'sum',f:['kiln1_hfo_pc_t'],lower:true},
  hfo2:{label:'Kiln 2 HFO',unit:'t',type:'sum',f:['kiln2_hfo_t'],lower:true},
  dsl:{label:'Diesel',unit:'L',type:'sum',f:['kiln1_diesel_l','kiln2_diesel_l'],lower:true},
  dsl1:{label:'Kiln 1 diesel',unit:'L',type:'sum',f:['kiln1_diesel_l'],lower:true},
  dsl2:{label:'Kiln 2 diesel',unit:'L',type:'sum',f:['kiln2_diesel_l'],lower:true},
  cb:{label:'Carbon black',unit:'t',type:'sum',f:['kiln1_carbon_black_kiln_t','kiln1_carbon_black_pc_t']},
  rdf:{label:'RDF',unit:'t',type:'sum',f:['kiln1_rdf_kiln_t','kiln1_rdf_pc_t']},
  // raw mix
  m_ls:{label:'Limestone',unit:'t',type:'sum',f:['rm1_mix_limestone_t']},
  m_clay:{label:'Clay',unit:'t',type:'sum',f:['rm1_mix_clay_t']},
  m_baux:{label:'Bauxite',unit:'t',type:'sum',f:['rm1_mix_bauxite_t']},
  m_fe:{label:'Iron oxide',unit:'t',type:'sum',f:['rm1_mix_iron_oxide_t']},
  m_fe40:{label:'Iron oxide type 40',unit:'t',type:'sum',f:['rm1_mix_iron_oxide_t40_t']},
  m_ore:{label:'Iron ore',unit:'t',type:'sum',f:['rm1_mix_iron_ore_t']},
  m_caf:{label:'CaF2',unit:'t',type:'sum',f:['rm1_mix_caf2_t']},
  m_pz:{label:'Pozzolana',unit:'t',type:'sum',f:['rm1_mix_pozzolana_t']},
  w_ls:{label:'White limestone',unit:'t',type:'sum',f:['rm2_mix_white_limestone_t']},
  w_sand:{label:'White sand',unit:'t',type:'sum',f:['rm2_mix_white_sand_t']},
  w_flu:{label:'Fluorspar',unit:'t',type:'sum',f:['rm2_mix_fluorspar_t']},
  w_pyr:{label:'Pyrophyllite',unit:'t',type:'sum',f:['rm2_mix_pyrophyllite_t']},
  w_fel:{label:'Feldspar',unit:'t',type:'sum',f:['rm2_mix_feldspar_t']},
  // closing stocks (as calculated in the report)
  s_opc:{label:'OPC clinker stock',unit:'t',type:'last',f:['stock_opc_clinker_l1_t']},
  s_src:{label:'SRC clinker stock',unit:'t',type:'last',f:['stock_src_clinker_t']},
  s_w1:{label:'White clinker CEM I stock',unit:'t',type:'last',f:['stock_wclk_wcem1_t']},
  s_w2:{label:'White clinker CEM II stock',unit:'t',type:'last',f:['stock_wclk_wcem2_t']},
  s_wcl:{label:'White clinker stock',unit:'t',type:'last',f:['stock_wclk_wcem1_t','stock_wclk_wcem2_t']},
  s_rej:{label:'Rejected clinker stock',unit:'t',type:'last',f:['stock_clinker_rejected_t']},
  s_rm:{label:'Raw meal stock · L1',unit:'t',type:'last',f:['stock_rawmeal_opc_t']},
  s_rmw:{label:'White raw meal stock',unit:'t',type:'last',f:['stock_rawmeal_white_t']},
  // year to date (as calculated in the report)
  y_k1:{label:'Grey clinker YTD',unit:'t',type:'last',f:['ytd_kiln1_clinker_opc_t','ytd_kiln1_clinker_src_t','ytd_kiln1_clinker_csa_t','ytd_kiln1_clinker_owc_t']},
  y_k2:{label:'White clinker YTD',unit:'t',type:'last',f:['ytd_kiln2_clinker_wcem1_t','ytd_kiln2_clinker_wcem2_t']},
  y_cg:{label:'Grey cement YTD',unit:'t',type:'last',f:['ytd_cm1_cement_opc_t','ytd_cm2_cement_opc_t','ytd_cm1_cement_src_t','ytd_cm2_cement_src_t','ytd_cm1_cement_owc_t','ytd_cm2_cement_owc_t','ytd_cm1_cement_fine_t','ytd_cm2_cement_fine_t','ytd_cm2_pozzolana_t']},
  y_cw:{label:'White cement YTD',unit:'t',type:'last',f:['ytd_cm1_cement_wcem1_t','ytd_cm2_cement_wcem1_t','ytd_cm1_cement_wcem2_t','ytd_cm1_cement_wcem2_325n_t']},
  y_d:{label:'Clinker dispatched YTD',unit:'t',type:'last',f:['ytd_opc_clinker_export_t','ytd_src_clinker_export_t','ytd_white_clinker_export_t']},
  y_hfo:{label:'HFO YTD',unit:'t',type:'last',f:['ytd_kiln1_hfo_t','ytd_kiln2_hfo_t']},
  y_dsl:{label:'Diesel YTD',unit:'L',type:'last',f:['ytd_kiln1_diesel_l','ytd_kiln2_diesel_l']},
};

/* Detail panel: what a tile breaks into (metric ids or field ids). Not listed = the metric's own fields. */
const DRILL = {
  cem:['c_opc','c_src','c_w1','c_w2','c_w325','c_owc','c_fine','c_pozz'],
  cem_grey:['c_opc','c_src','c_owc','c_fine','c_pozz'], cem_white:['c_w1','c_w2','c_w325'],
  disp:['d_opc','d_white','d_src'], hfo:['hfo1_k','hfo1_pc','hfo2'], hfo1:['hfo1_k','hfo1_pc'],
  rm1:['m_ls','m_clay','m_baux','m_fe','m_fe40','m_ore','m_caf','m_pz'], rm2:['w_ls','w_sand','w_flu','w_pyr','w_fel'],
  cm1_out:['cm1_cement_opc_t','cm1_cement_src_t','cm1_cement_wcem1_t','cm1_cement_wcem2_t','cm1_cement_wcem2_325n_t','cm1_cement_owc_t','cm1_cement_fine_t'],
  cm2_out:['cm2_cement_opc_t','cm2_cement_src_t','cm2_cement_wcem1_t','cm2_cement_owc_t','cm2_cement_fine_t','cm2_cement_pozz_t'],
  s_wcl:['s_w1','s_w2'], k1_heat:['hfo1','k1'], k2_heat:['hfo2','k2_all'], k1_tph:['k1','k1_h'], k2_tph:['k2_all','k2_hw'], rm2_tph:['rm2','rm2_hw'],
  dsl:['dsl1','dsl2'], k1:['kiln1_clinker_opc_t','kiln1_clinker_src_t','kiln1_clinker_csa_t','kiln1_clinker_owc_t','k1_h','k1_rm'],
  k2:['kiln2_clinker_wcem1_t','kiln2_clinker_wcem2_t','k2_rej','k2_h','k2_rm'],
};

/* Cement recipe blocks, exactly as the report has them: one block per mill and product.
   m = the mill named in the block header ('Not named' = the report does not say which mill).
   out = that mill's production of the product. */
const RECIPES = [
  {p:'OPC', m:'CM-1', out:'cm1_cement_opc_t', clk:['recipe_cm1_opc_clinker_t'], gyp:['recipe_cm1_opc_gypsum_t'], ls:['recipe_cm1_opc_hg_limestone_t']},
  {p:'OPC', m:'CM-2', out:'cm2_cement_opc_t', clk:['recipe_cm2_opc_clinker_t'], gyp:['recipe_cm2_opc_gypsum_t'], ls:['recipe_cm2_opc_hg_limestone_t'], pz:['recipe_cm2_opc_pozzolana_t']},
  {p:'SRC', m:'CM-1', out:'cm1_cement_src_t', clk:['recipe_cm1_src_clinker_t'], gyp:['recipe_cm1_src_gypsum_t'], ls:['recipe_cm1_src_hg_limestone_t']},
  {p:'SRC', m:'CM-2', out:'cm2_cement_src_t', clk:['recipe_cm2_src_clinker_t'], gyp:['recipe_cm2_src_gypsum_t'], ls:['recipe_cm2_src_hg_limestone_t']},
  {p:'White CEM I', m:'CM-1', out:'cm1_cement_wcem1_t', clk:['recipe_cm1_wcem1_clinker_t'], gyp:['recipe_cm1_wcem1_gypsum_t'], ls:['recipe_cm1_wcem1_hg_limestone_t']},
  {p:'White CEM II', m:'CM-1', out:'cm1_cement_wcem2_t', clk:['recipe_cm1_wcem2_clinker_t'], gyp:['recipe_cm1_wcem2_gypsum_t'], ls:['recipe_cm1_wcem2_hg_limestone_t']},
  {p:'White CEM II 32.5N', m:'CM-1', out:'cm1_cement_wcem2_325n_t', clk:['recipe_cm1_wcem2_325n_clinker_t'], gyp:['recipe_cm1_wcem2_325n_gypsum_t'], ls:['recipe_cm1_wcem2_325n_hg_limestone_t']},
  {p:'Oil well cement', m:'CM-2', out:'cm2_cement_owc_t', clk:['recipe_cm2_owc_clinker_t'], gyp:['recipe_cm2_owc_gypsum_t'], ls:['recipe_cm2_owc_hg_limestone_t']},
  {p:'Fine cement', m:'Not named', out:'c_fine', clk:['recipe_cmx_fine_clinker_t'], gyp:['recipe_cmx_fine_gypsum_t'], ls:['recipe_cmx_fine_hg_limestone_t','recipe_cmx_fine_hg_limestone_2_t']},
  {p:'Pozzolana', m:'Not named', out:'c_pozz', clk:[], gyp:[], ls:[], pz:['recipe_cmx_pozz_pozzolana_t'], oth:['recipe_cmx_pozz_other_t','recipe_cmx_pozz_raw_sand_t']},
];

/* Mill materials per cement mill, built from RECIPES above (so a recipe change updates these too). */
const MILLS = [
  {k:'cm1', m:'CM-1', name:'Cement mill 1', out:'cm1_out'},
  {k:'cm2', m:'CM-2', name:'Cement mill 2', out:'cm2_out'},
  {k:'cmx', m:'Not named', name:'Mill not named', out:null},
];
const MILL_MATS = [['clk','Clinker ground'],['gyp','Gypsum'],['ls','HG limestone'],['pz','Pozzolana'],['oth','Other material']];
MILL_MATS.forEach(([x,lab])=>{
  const per=[];
  MILLS.forEach(ml=>{const f=RECIPES.filter(r=>r.m===ml.m).flatMap(r=>r[x]||[]);
    if(f.length){METRICS[`${ml.k}_${x}`]={label:`${ml.name} · ${lab.toLowerCase()}`,unit:'t',type:'sum',f};per.push(`${ml.k}_${x}`);}});
  if(METRICS['mill_'+x])DRILL['mill_'+x]=per;
});

/* Equipment cards (like the DG fleet on the power plant dashboard) */
const EQUIP = [
  {id:'Raw mill 1', out:'rm1', h:'rm1_h', rate:'rm1_tph'},
  {id:'Kiln 1', out:'k1', h:'k1_h', rate:'k1_tph', extra:['k1_heat','kcal/kg']},
  {id:'Raw mill 2', out:'rm2', h:'rm2_h', rate:'rm2_tph'},
  {id:'Kiln 2', out:'k2', h:'k2_h', rate:'k2_tph', extra:['k2_heat','kcal/kg']},
  {id:'Cement mill 1', out:'cm1_out', h:'cm1_h', rate:'cm1_tph'},
  {id:'Cement mill 2', out:'cm2_out', h:'cm2_h', rate:'cm2_tph'},
];

/* Daily table columns (Data tab + CSV) */
const TABLE_COLS = ['k1','k1_h','k1_tph','k1_heat','k2','k2_h','k2_rej','rm1','rm2','cem_grey','cem_white','disp','hfo','s_opc','s_wcl'];

/* Tabs */
const TABS = [
  {id:'overview', label:'📊 Overview'}, {id:'kilns', label:'🔥 Kilns'}, {id:'cement', label:'🏭 Cement'},
  {id:'raw', label:'⛰️ Raw materials'}, {id:'fuel', label:'⛽ Fuel'}, {id:'stock', label:'📦 Stocks & dispatch'}, {id:'data', label:'🗂️ Data'},
];

/* Themes — "Kiln Glow" is new; the other four are exactly the power plant dashboard's.
   series = which of the theme's colours the charts use (line 1 / line 2 kept clearly different). */
const THEMES = {
  kiln:{name:'Kiln Glow',desc:'Night navy · ember · NRCC special',dots:['#0b1020','#ff8a3d','#4cc9f0'],
    v:{bg:'#0b1020',surface:'#121a2e',surface2:'#0e1526',border:'#223052',text:'#eef3ff',dim:'#9aa8c7',faint:'#5f6d8f',header:'#0d1426',accent:'#ff8a3d',accent2:'#4cc9f0',green:'#3ddc97',amber:'#ffc857',red:'#ff6b6b',grad1:'#141d33',grad2:'#0f1729',onacc:'#1a0d03'},
    series:['#ff8a3d','#4cc9f0','#b388ff','#ffc857','#3ddc97'],grid:'#1a2440',tick:'#5f6d8f'},
  midnight:{name:'Midnight',desc:'Dark teal · premium',dots:['#0a0e14','#36d399','#60a5fa'],
    v:{bg:'#0a0e14',surface:'#10151f',surface2:'#0d121b',border:'#1d2734',text:'#e8eef6',dim:'#8a99ad',faint:'#5b6878',header:'#0b0f17',accent:'#36d399',accent2:'#60a5fa',green:'#34d399',amber:'#fbbf24',red:'#f87171',grad1:'#10151f',grad2:'#0d121b',onacc:'#06231a'},
    series:['#36d399','#60a5fa','#fbbf24','#a78bfa','#f472b6'],grid:'#161d29',tick:'#5b6878'},
  obsidian:{name:'Obsidian Gold',desc:'Black · gold luxe',dots:['#0c0c0e','#d4af37','#c9a227'],
    v:{bg:'#0c0c0e',surface:'#16161a',surface2:'#101013',border:'#2a2a30',text:'#f5f3ec',dim:'#a8a499',faint:'#6b6960',header:'#0e0e10',accent:'#d4af37',accent2:'#c9a227',green:'#7bc96f',amber:'#e0b341',red:'#e88b8b',grad1:'#17171b',grad2:'#101013',onacc:'#1a1405'},
    series:['#d4af37','#7a8a99','#e8d9a0','#9c8540','#c9a227'],grid:'#222228',tick:'#6b6960'},
  royal:{name:'Royal Indigo',desc:'Indigo · lilac',dots:['#14122b','#a78bfa','#f0abfc'],
    v:{bg:'#14122b',surface:'#1e1b3a',surface2:'#181530',border:'#2e2a52',text:'#ece9ff',dim:'#a39fc9',faint:'#6f6b9a',header:'#161430',accent:'#a78bfa',accent2:'#f0abfc',green:'#5eead4',amber:'#fbbf24',red:'#fb7185',grad1:'#211d40',grad2:'#181530',onacc:'#140c2c'},
    series:['#a78bfa','#5eead4','#fbbf24','#f0abfc','#818cf8'],grid:'#262248',tick:'#6f6b9a'},
  platinum:{name:'Platinum',desc:'Light · corporate',dots:['#ffffff','#0d9488','#2563eb'],
    v:{bg:'#f0f4f8',surface:'#ffffff',surface2:'#f8fafc',border:'#e2e8f0',text:'#0f172a',dim:'#475569',faint:'#94a3b8',header:'#ffffff',accent:'#0d9488',accent2:'#2563eb',green:'#16a34a',amber:'#d97706',red:'#dc2626',grad1:'#ffffff',grad2:'#f8fafc',onacc:'#ffffff'},
    series:['#0d9488','#2563eb','#d97706','#7c3aed','#db2777'],grid:'#eef2f6',tick:'#94a3b8'},
};
const DEFAULT_THEME = 'platinum';
