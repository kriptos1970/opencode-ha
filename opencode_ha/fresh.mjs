import {mkdir,rename,stat,writeFile,rm,copyFile,chmod} from 'node:fs/promises';

const exists=async file=>{try{await stat(file);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}};

// One explicit, one-time choice for the 0.5.0 space. With backup the previous
// data is renamed, not deleted, so the administrator can roll back.
export async function prepareFresh(options,{data='/data',workspace='/share/opencode-workspaces',backup='/share/opencode-backups/fresh-0.5.0'}={}){
  const action=options.installation_action;
  if(!['fresh_0_5_0','fresh_0_5_0_no_backup'].includes(action))return;
  const marker=data+'/fresh-0.5.0-complete';
  if(await exists(marker))return;
  if(action==='fresh_0_5_0_no_backup'){
    for(const target of [data+'/ui-v04',data+'/ui-v05',data+'/workers',data+'/chats',data+'/media',workspace])await rm(target,{recursive:true,force:true});
  }else{
    const target=data+'/backups/fresh-0.5.0';
    await mkdir(target,{recursive:true,mode:0o700});
    await mkdir(backup,{recursive:true,mode:0o700});
    await copyFile(data+'/options.json',target+'/options.json').then(()=>chmod(target+'/options.json',0o600)).catch(error=>{if(error.code!=='ENOENT')throw error;});
    for(const [source,destination]of [
      [data+'/ui-v04',target+'/ui-v04'],
      [data+'/ui-v05',target+'/ui-v05'],
      [data+'/workers',target+'/workers'],
      [data+'/chats',target+'/chats'],
      [data+'/media',target+'/media'],
      [workspace,backup+'/workspaces']
    ]){
      if(await exists(destination)){if(await exists(source))throw Error('Il backup del nuovo spazio esiste già. Verifica /data/backups/fresh-0.5.0 prima di proseguire.');continue;}
      if(await exists(source))await rename(source,destination);
    }
  }
  for(const dir of [data+'/ui-v05',data+'/ui-v05/chats',data+'/ui-v05/media'])await mkdir(dir,{recursive:true,mode:0o700});
  await writeFile(marker,new Date().toISOString(),{mode:0o600});
}
