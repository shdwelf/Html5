import assert from 'node:assert/strict';
import { pdfFixture } from './fixtures-ebook.mjs';
import { scanPdfFixture } from './fixtures-pdf-scan.mjs';
// Exercise the identical public reader UI from a JAR or extracted XDC origin.
// Fixtures are original synthetic text/graphics, never a private ebook or target binary.
// Opt in to PDF only for current rebuilt deliveries, not historical SITE-K snapshots.
export async function assertEmbeddedEbook(page, { pdf = false, scan = false } = {}){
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
  if (scan) {
    assert.ok(pdf, 'scan checks are only for freshly rebuilt PDF-enabled deliveries');
    await page.evaluate(bytes => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([new Uint8Array(bytes)], 'delivery-original-scan.pdf', { type: 'application/pdf' }));
      const input = document.getElementById('ebookInput'); input.files = transfer.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }, Array.from(scanPdfFixture()));
    await page.click('#ebookConvert');
    await page.waitForFunction(() => ['ready','error'].includes(document.getElementById('ebookStatus').dataset.state), { timeout:60000 });
    assert.equal(await page.$eval('#ebookStatus', n => n.dataset.state), 'ready', await page.$eval('#ebookStatus', n => n.textContent));
    await page.click('#ebookView');
    for (const [index, order] of [[1,['red','green','blue','purple']], [2,['blue','red','purple','green']]]) {
      if (index > 1) await page.click('#nextButton');
      await page.waitForFunction(index => document.getElementById('status').textContent === `Page ${index} of 2 rendered locally.`, { timeout:30000 }, index);
      const colors = await page.$eval('#pageCanvas', canvas => {
        const { width,height }=canvas, data=canvas.getContext('2d').getImageData(0,0,width,height).data;
        const corners=Array.from({length:4},()=>({red:0,green:0,blue:0,purple:0}));
        for(let y=0;y<height;y++)for(let x=0;x<width;x++){
          const at=(y*width+x)*4,r=data[at],g=data[at+1],b=data[at+2],q=corners[(y>=height/2?2:0)+(x>=width/2?1:0)];
          if(r>150&&g<90&&b<110)q.red++;if(g>90&&g>r*1.4&&g>b*1.4)q.green++;
          if(b>140&&r<110&&g<130)q.blue++;if(r>110&&b>110&&g<100)q.purple++;
        }
        const at=(Math.floor(height/2)*width+Math.floor(width/2))*4;
        return { corners,center:[...data.slice(at,at+3)] };
      });
      for(const [corner,color] of order.entries()) assert.ok(colors.corners[corner][color]>1000, `embedded scan ${index}: real ${color} corner retained`);
      assert.ok(colors.center[0]>200&&colors.center[1]>80&&colors.center[1]<175&&colors.center[2]<85,'embedded real JBIG2 soft-mask hole reveals orange vector background');
    }
  }
}
