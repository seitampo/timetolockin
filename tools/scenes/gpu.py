# Один кусок съёмки: blender -b -P gpu.py -- sea8.py pull 0-6 40
import sys,os
os.chdir(os.path.dirname(os.path.abspath(__file__)));sys.path.insert(0,os.getcwd());a=sys.argv[sys.argv.index('--')+1:]
os.environ['O']=os.path.join(os.getcwd(),os.environ.get('OUTDIR','out'))+os.sep;import bpy,lib
old=lib.setup
def setup(*p,**k):
    s=old(*p,**k)
    if os.environ.get('DEV')!='CPU':
        pr=bpy.context.preferences.addons['cycles'].preferences;pr.compute_device_type='OPTIX';pr.refresh_devices()
        for d in pr.devices:d.use=d.type=='OPTIX'
        if not any(d.use for d in pr.devices):raise SystemExit('нет видеокарты OPTIX')
        s.cycles.device='GPU'
    return s
lib.setup=setup;sys.argv=a
exec(compile(open(a[0],encoding='utf-8').read(),a[0],'exec'),{'__name__':'__main__','__file__':a[0]})
open(os.environ['O']+'job-'+'-'.join(a[1:3]).replace(',','.')+'.done','w').close()
