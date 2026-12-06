export const regionId=env=>String(env.CEE_GOOGLE_REGION_ID||'Lagos').trim()||'Lagos';
export const regionalOnly=env=>String(env.CEE_GOOGLE_REGIONAL_ONLY||'').toLowerCase()==='true';
export const isLagos=(env,id)=>String(id||'').toLowerCase()===regionId(env).toLowerCase();
