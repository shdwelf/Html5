import assert from 'node:assert/strict';
// Exercise the identical public reader UI from a JAR or extracted XDC origin.
// The file is original synthetic text, never a private ebook or target binary.
export async function assertEmbeddedEbook(page){
  await page.waitForFunction(()=>document.querySelectorAll('#ebookFormats tr').length===18);
  await page.evaluate(()=>{const transfer=new DataTransfer();transfer.items.add(new File(['A local book inside an offline delivery.\n\nThis original synthetic paragraph must become actual DjVu page pixels.'],'delivery-control.txt',{type:'text/plain'}));const input=document.getElementById('ebookInput');input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}));});
  await page.click('#ebookConvert');
  await page.waitForFunction(()=>['ready','error'].includes(document.getElementById('ebookStatus').dataset.state),{timeout:60000});
  assert.equal(await page.$eval('#ebookStatus',n=>n.dataset.state),'ready',await page.$eval('#ebookStatus',n=>n.textContent));
  await page.click('#ebookView');
  await page.waitForFunction(()=>document.getElementById('status').textContent==='Page 1 of 1 rendered locally.',{timeout:30000});
  const ink=await page.$eval('#pageCanvas',c=>{const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let count=0;for(let i=0;i<data.length;i+=4)if(data[i]<170&&data[i+1]<170&&data[i+2]<170)count++;return count;});
  assert.ok(ink>500,'independent decoder renders real converted text from the embedded encoder');
}
