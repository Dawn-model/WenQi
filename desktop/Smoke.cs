using System;
using System.Threading.Tasks;
using System.IO;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Web.WebView2.Core;

sealed partial class Wenqi {
    private void dataPathForTest(){data=Path.Combine(root,"test-profile");}
    private async Task Check(WebView2 view) {
        var web=view.CoreWebView2;
        for (int n=0;n<120;n++){
            if(await web.ExecuteScriptAsync("!!document.querySelector('.chatHelp')")=="true")break;
            await Task.Delay(200);
        }
        using(var img=File.Create(Path.Combine(root,"home.png")))await web.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,img);
        await web.ExecuteScriptAsync(@"(async()=>{
          const post=async(path,body)=>{
            const r=await fetch('/v1/'+path,{method:'POST',body:typeof body==='string'?body:JSON.stringify(body)});
            if(!r.ok)throw Error(await r.text());return r;
          };
          const settings=await (await fetch('/v1/settings')).json();
          const tests=[];
          for(const {id} of settings.data.models)tests.push((await(await post('test',{id})).json()).data.ok);
          if(tests.length!==2||!tests.every(Boolean)||settings.data.mode!=='hybrid')throw Error('Invalid models');
          const folder=(await(await post('folders',{name:'测试'+Date.now()})).json()).data;
          const f=(await(await post('files?name=Jupiter.txt&folder='+folder.id,'Jupiter is the largest planet in the solar system.')).json()).data;
          const session=(await(await post('chat/sessions',{})).json()).data;
          const answer=await(await post('chat/sessions/'+session.id+'/completions',{content:'太阳系最大的行星是什么？',folderIds:[folder.id],modelId:''})).text();
          if(!answer.includes('Jupiter.txt')||!answer.includes('重排序'))throw Error(answer.slice(-300));
          const href='/v1/files/'+f.id+'/original';
          if(!(await(await fetch(href)).text()).includes('Jupiter'))throw Error('original');
          const link=document.createElement('a');link.href=href;link.target='_blank';link.rel='noreferrer';document.body.appendChild(link);link.click();
          const button=Array.from(document.querySelectorAll('button')).find(b=>b.title==='设置'||b.innerText.trim()==='设置');button.click();
          setTimeout(()=>Array.from(document.querySelectorAll('nav button')).find(b=>b.innerText.trim()==='检索设置')?.click(),300);
          window.result='OK';
        })().catch(e=>window.result='FAIL '+e.message)");
        for(int n=0;n<150;n++) {
            await Task.Delay(300);
            var result=await web.ExecuteScriptAsync("window.result||''");
            if(result.Contains("FAIL"))throw new Exception(result);
            if(result.Contains("OK")){
                await Task.Delay(900);
                using(var img=File.Create(Path.Combine(root,"settings.png"))) await web.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,img);
                if(await web.ExecuteScriptAsync("!!document.getElementById('rankHint')")!="true")throw new Exception("Settings not shown");
                if(OwnedForms.Length!=1)throw new Exception("No document viewer");
                var viewer=(WebView2)OwnedForms[0].Controls[0];
                if(await viewer.CoreWebView2.ExecuteScriptAsync("document.body.innerText.includes('Jupiter')")!="true")throw new Exception("Document not loaded");
                File.WriteAllText(Path.Combine(root,"test-ok.txt"),"PASS");
                Close();return;
            }
        }
        throw new Exception("timeout "+(await web.ExecuteScriptAsync("document.body.innerText.slice(0,300)")));
    }
}
