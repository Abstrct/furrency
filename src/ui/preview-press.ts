/** A live update can change what a button will do before a held key or
 * finger is released. Activate only the version the player pressed. */
export function previewPress<T extends number|string>(button:HTMLButtonElement,
    preview:()=>T, activate:(pressed:T|undefined)=>void) {
  let pointer:T|undefined,space:T|undefined;
  const clear=()=>{pointer=space=undefined;};
  button.addEventListener('pointerdown',()=>{pointer=preview();});
  button.addEventListener('pointercancel',clear);
  button.addEventListener('keydown',e=>{
    if(e.key===' ' && !e.repeat)space=preview();
  });
  button.addEventListener('blur',()=>{space=undefined;});
  button.addEventListener('click',e=>{
    // Enter and assistive technology can send clicks without a press.
    const pressed=e.detail?pointer:space??preview();
    clear();
    activate(pressed);
  });
  return clear;
}
