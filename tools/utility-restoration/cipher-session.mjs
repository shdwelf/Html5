export function cipherStatus(message) {
  const element=document.getElementById('cipher-status');if(element)element.textContent=message;
}
export async function cipherCopy(value) {
  try{if(!navigator.clipboard?.writeText)throw Error();await navigator.clipboard.writeText(String(value));cipherStatus('Copied to clipboard.');return true;}
  catch{cipherStatus('Clipboard unavailable or denied. Nothing was copied; select the displayed text manually.');return false;}
}
export function createCipherRecipeToolbar(React,core,operations,download) {
  return function RecipeFiles({input,steps,onImport}){
    const epoch=React.useRef(0),mounted=React.useRef(true),h=React.createElement;
    React.useEffect(()=>{epoch.current++;},[input,steps]);
    React.useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;epoch.current++;};},[]);
    async function load(event){const file=event.target.files?.[0];event.target.value='';const generation=++epoch.current;try{
      if(!file||file.size>131072)throw Error('Select a recipe JSON up to 128 KiB');const source=await file.text();if(!mounted.current||generation!==epoch.current)return;
      const parsed=core.recipe(source,operations);onImport(parsed);cipherStatus('Validated plaintext recipe imported into memory.');
    }catch(error){if(mounted.current&&generation===epoch.current)cipherStatus('Import refused; session unchanged: '+error.message);}}
    return h('section',{className:'review-toolbar','aria-label':'Cipher Kitchen recipe files'},
      h('p',null,'Plaintext recipe exchange. Input and keys are included in JSON, never in the app HTML download. At most 32 steps / 16,384 input characters. No automatic browser storage.'),
      h('button',{type:'button','data-cipher-export-recipe':'',onClick:()=>{try{const value=core.recipe({schema:'cipher-recipe/1',input,recipe:steps},operations);download(JSON.stringify(value,null,2)+'\n','application/json','cipher-recipe.json');cipherStatus('Plaintext recipe download requested; check your browser.');}catch(error){cipherStatus('Export refused: '+error.message);}}},'Export plaintext recipe JSON'),
      h('label',null,'Import recipe JSON',h('input',{type:'file',accept:'.json,application/json','data-cipher-import-recipe':'',onChange:load})),
      h('button',{type:'button','data-cipher-clear-recipe':'',onClick:()=>{epoch.current++;onImport({schema:'cipher-recipe/1',input:'',recipe:[]});cipherStatus('Recipe cleared from this session; existing downloads are unchanged.');}},'Clear recipe & input'));
  };
}
export function cipherRuntimeSetup() {
  // Preserve source links as deliberate external navigation only; no embedded services.
  document.addEventListener('click',event=>{
    const anchor=event.target.closest?.('a');if(!anchor)return;
    if(/^(?:javascript|vbscript):/iu.test(anchor.getAttribute('href')||'')){event.preventDefault();cipherStatus('Unsafe link refused.');}
  });
  // DOM limits complement function-level bounds; numeric fields keep their own min/max.
  const limit=()=>{for(const field of document.querySelectorAll('textarea,input:not([type]),input[type=text],input[type=password]'))field.maxLength=16384;};
  new MutationObserver(limit).observe(document.getElementById('root'),{childList:true,subtree:true});limit();
}
