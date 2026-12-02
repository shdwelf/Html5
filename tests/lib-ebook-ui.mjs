import assert from 'node:assert/strict';
import { pdfFixture } from './fixtures-ebook.mjs';
// Exercise the identical public reader UI from a JAR or extracted XDC origin.
// Fixtures are original synthetic text/graphics, never a private ebook or target binary.
// Opt in to PDF only for current rebuilt deliveries, not historical SITE-K snapshots.
export async function assertEmbeddedEbook(page, { pdf = false } = {}){
  await page.waitForFunction(expected => document.querySelectorAll('#ebookFormats tr').length === expected, {}, pdf ? 19 : 18);
  await page.evaluate(()=>{const transfer=new DataTransfer();transfer.items.add(new File(['A local book inside an offline delivery.\n\nThis original synthetic paragraph must become actual DjVu page pixels.'],'delivery-control.txt',{type:'text/plain'}));const input=document.getElementById('ebookInput');input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}));});
  await page.click('#ebookConvert');
  await page.waitForFunction(()=>['ready','error'].includes(document.getElementById('ebookStatus').dataset.state),{timeout:60000});
  assert.equal(await page.$eval('#ebookStatus',n=>n.dataset.state),'ready',await page.$eval('#ebookStatus',n=>n.textContent));
  await page.click('#ebookView');
  await page.waitForFunction(()=>document.getElementById('status').textContent==='Page 1 of 1 rendered locally.',{timeout:30000});
  const ink=await page.$eval('#pageCanvas',c=>{const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let count=0;for(let i=0;i<data.length;i+=4)if(data[i]<170&&data[i+1]<170&&data[i+2]<170)count++;return count;});
  assert.ok(ink>500,'independent decoder renders real converted text from the embedded encoder');
  if (pdf) {
    await page.evaluate(bytes => {
      delete globalThis.__ebookScript;
      const transfer = new DataTransfer();
      transfer.items.add(new File([new Uint8Array(bytes)], 'delivery-pdf-control.pdf', { type: 'application/pdf' }));
      const input = document.getElementById('ebookInput'); input.files = transfer.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }, Array.from(pdfFixture()));
    await page.click('#ebookConvert');
    await page.waitForFunction(() => ['ready', 'error'].includes(document.getElementById('ebookStatus').dataset.state), { timeout: 60000 });
    assert.equal(await page.$eval('#ebookStatus', node => node.dataset.state), 'ready', await page.$eval('#ebookStatus', node => node.textContent));
    await page.click('#ebookView');
    await page.waitForFunction(() => document.getElementById('status').textContent === 'Page 1 of 1 rendered locally.', { timeout: 30000 });
    const blue = await page.$eval('#pageCanvas', canvas => {
      const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      let count = 0;
      for (let i = 0; i < data.length; i += 4) if (data[i + 2] > 100 && data[i + 2] > data[i] * 1.5 && data[i + 2] > data[i + 1] * 1.25) count++;
      return count;
    });
    assert.ok(blue > 1000, 'independent decoder renders actual blue vector PDF graphics after conversion inside delivery');
    assert.equal(await page.evaluate(() => globalThis.__ebookScript), undefined, 'PDF document actions must not execute');
  }
}
