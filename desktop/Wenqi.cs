using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("文栖 · 本地文献助手")]
[assembly: AssemblyCompany("共路Party")]
[assembly: AssemblyProduct("文栖")]
[assembly: AssemblyCopyright("Dawn Wang · 共路Party")]
[assembly: AssemblyVersion("1.4.4.0")]
[assembly: AssemblyFileVersion("1.4.4.0")]

sealed partial class Wenqi : Form {
    private readonly string token = Guid.NewGuid().ToString("N");
    private readonly string root = AppDomain.CurrentDomain.BaseDirectory;
    private string data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "WenqiDesktop");
#if !PREVIEW
    private Process service;
#endif
    private string origin;
    private CoreWebView2Environment engine;
    private bool closing;
    private readonly Label status = new Label {Dock=DockStyle.Fill, Text="正在打开文栖…", TextAlign=ContentAlignment.MiddleCenter};
    [DllImport("user32.dll")] private static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] private static extern bool SetForegroundWindow(IntPtr handle);
    [DllImport("user32.dll")] private static extern bool ShowWindowAsync(IntPtr handle, int cmd);

    [STAThread] static void Main() {
        SetProcessDPIAware();
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        bool first;
#if PREVIEW
        const string instance = "WenqiPreview";
#else
        const string instance = "Wenqi";
#endif
        using (var gate = new Mutex(true, @"Local\Party.Gonglu."+instance+"Desktop",out first)) {
            if(!first) {
                foreach(var app in Process.GetProcessesByName(instance)) {
                    if(app.MainWindowHandle==IntPtr.Zero) continue;
                    ShowWindowAsync(app.MainWindowHandle,9);
                    SetForegroundWindow(app.MainWindowHandle);
                    break;
                }
                return;
            }
            using(var window = new Wenqi()) Application.Run(window);
        }
    }

    public Wenqi() {
#if PREVIEW
        Text="文栖 · 开发预览";
        data=Path.Combine(Environment.CurrentDirectory,"local-data","preview");
        token=Console.ReadLine();
#else
        Text="文栖 · 本地文献助手";
#endif
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition=FormStartPosition.CenterScreen;
        var bounds=Screen.PrimaryScreen.WorkingArea;
        using (var screen=Graphics.FromHwnd(IntPtr.Zero)) {
            float ratio=screen.DpiX/96f;
            Size=new Size(Math.Min((int)(1220*ratio),bounds.Width*94/100),Math.Min((int)(825*ratio),bounds.Height*94/100));
            MinimumSize=new Size(Math.Min((int)(780*ratio),Width),Math.Min((int)(545*ratio),Height));
        }
        BackColor=Color.White;
        Controls.Add(status);
        Shown+=Start;
        FormClosing+=(sender,e)=>{closing=true;};
#if !PREVIEW
        FormClosed+=(sender,e)=>{
            if(service==null)return;
            try { if(!service.HasExited) service.StandardInput.Close(); } catch (IOException) {}
            service.Dispose();
        };
#endif
    }

    private async void Start(object sender,EventArgs args) {
        try {
#if SMOKE
            dataPathForTest();
#endif
            Directory.CreateDirectory(data);
#if PREVIEW
            origin=Console.ReadLine();
            if(String.IsNullOrEmpty(token) || origin==null || !Regex.IsMatch(origin,@"^http://127\.0\.0\.1:\d+$"))
                throw new Exception("请从源码目录运行 npm run dev");
            // The npm process owns the input pipe. Exit with it on Ctrl+C.
            CloseWithPreviewServer();
#else
            var info=new ProcessStartInfo(Path.Combine(root,"runtime","node.exe"),"client/local/server.mjs") {
                WorkingDirectory=root, UseShellExecute=false, CreateNoWindow=true,
                RedirectStandardInput=true,RedirectStandardOutput=true
            };
            info.EnvironmentVariables["LIBRARY_HOME"]=Path.Combine(data,"library");
            info.EnvironmentVariables["LIBRARY_PORT"]="17322";
            info.EnvironmentVariables["WENQI_SESSION"]=token;
            service=Process.Start(info);
            var ready=service.StandardOutput.ReadLineAsync();
            if(await Task.WhenAny(ready,Task.Delay(25000))!=ready)throw new Exception("本机服务启动超时，请重试。");
            origin=await ready;
            if(closing)return;
            if(origin==null || !Regex.IsMatch(origin,@"^http://127\.0\.0\.1:\d+$"))throw new Exception("无法启动本机检索服务，请确认安装文件完整。");
            service.SynchronizingObject=this;
            service.Exited+=(s,e)=>{if(!closing){status.Text="本机检索服务已关闭，请重新打开文栖。";status.BringToFront();}};
            service.EnableRaisingEvents=true;
#endif
            engine=await CoreWebView2Environment.CreateAsync(null, Path.Combine(data,"WebView"));
            if(closing)return;
            var view=await CreateView(this,origin+"/",true);
#if SMOKE
            await Check(view);
#endif
        } catch(Exception ex) {
            if(closing)return;
#if PREVIEW
            Console.Error.WriteLine(ex.Message);
            Environment.ExitCode=1;
#elif SMOKE
            File.WriteAllText(Path.Combine(root,"test-error.txt"),ex.ToString());
            Environment.ExitCode=1;
#else
            MessageBox.Show(this,"请检查安装是否完整，并确认应用数据目录可写。\n\n"+ex.Message,"文栖启动失败",MessageBoxButtons.OK,MessageBoxIcon.Error);
#endif
            Close();
        }
    }
#if PREVIEW
    private async void CloseWithPreviewServer() {
        await Task.Run(() => Console.ReadLine());
        if(!closing) Close();
    }
#endif
    private async Task<WebView2> CreateView(Form form,string url,bool home) {
        var view=new WebView2 { Dock=DockStyle.Fill,DefaultBackgroundColor=Color.White };
        form.Controls.Add(view);
        await view.EnsureCoreWebView2Async(engine);
        var web=view.CoreWebView2;
        web.Settings.AreDevToolsEnabled=false;
        web.Settings.AreHostObjectsAllowed=false;
        web.Settings.IsWebMessageEnabled=false;
        web.Settings.IsPasswordAutosaveEnabled=false;
        web.Settings.IsGeneralAutofillEnabled=false;
        web.AddWebResourceRequestedFilter(origin+"/*",CoreWebView2WebResourceContext.All);
        web.WebResourceRequested+=(s,e)=>{
            if(e.Request.Uri.StartsWith(origin+"/",StringComparison.Ordinal))
                e.Request.Headers.SetHeader("X-Wenqi-Session",token);
        };
        web.NavigationStarting+=(s,e)=>{
            if(!e.Uri.StartsWith(origin+"/",StringComparison.Ordinal) && e.Uri!="about:blank")e.Cancel=true;
        };
        web.NewWindowRequested+=(s,e)=>{
            e.Handled=true;
            Uri dest;
            if(!Uri.TryCreate(e.Uri,UriKind.Absolute,out dest))return;
            if(dest.GetLeftPart(UriPartial.Authority)==origin) {
                if(home && Regex.IsMatch(dest.AbsolutePath,@"^/v1/files/[0-9a-f-]+/original$"))BeginInvoke(new Action(()=>OpenOriginal(dest.AbsoluteUri)));
                return;
            }
            if(dest.Scheme=="https" || dest.Scheme=="http" || dest.Scheme=="mailto"){
                try {Process.Start(new ProcessStartInfo(dest.AbsoluteUri){UseShellExecute=true});}
                catch(Exception ex){MessageBox.Show(ex.Message,"无法打开链接");}
            }
        };
        web.NavigationCompleted+=(s,e)=>{
            if(!e.IsSuccess && e.WebErrorStatus!=CoreWebView2WebErrorStatus.OperationCanceled && home) {
                status.Text="页面无法加载，请退出后重新打开文栖。";
                status.BringToFront();
            }
        };
        view.BringToFront();
        web.Navigate(url);
        return view;
    }
    private async void OpenOriginal(string url) {
        var doc=new Form {Text="文栖 · 阅读原文",Icon=Icon,Size=Size,StartPosition=FormStartPosition.CenterScreen};
        doc.Show(this);
        try { await CreateView(doc,url,false); }
        catch(Exception ex){if(!doc.IsDisposed){doc.Close();MessageBox.Show(this,ex.Message,"无法打开原文");}}
    }
}
