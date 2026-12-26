# Вся съёмка по списку jobs-<игра>.txt, два Blender сразу. Запуск: blender -b -P run_all.py -- jobs-fishing.txt
# Можно остановить и запустить снова: готовое не переснимает. Настройки компьютера не меняет, только просит не засыпать, пока работает.
import sys,os,subprocess,threading,time,json,bpy
os.chdir(os.path.dirname(os.path.abspath(__file__)));lst=sys.argv[sys.argv.index('--')+1];name=lst[5:-4];out=os.path.abspath('out-'+name);os.makedirs(out,exist_ok=True)
J=[l.split() for l in open(lst,encoding='utf-8') if l.strip()];lock=threading.Lock();t0=time.time();state=dict(total=len(J),done=0,failed=[],stop='');queue=list(enumerate(J));win=os.name=='nt'
def say(s):
    with open(os.path.join(out,'log.txt'),'a',encoding='utf-8') as f:f.write(time.strftime('%H:%M:%S ')+s+'\n')
def save():json.dump(dict(state,minutes=round((time.time()-t0)/60,1),frames=len([f for f in os.listdir(out) if f.endswith('.webp')])),open(os.path.join(out,'state.json'),'w'))
def low():
    if not win:return False
    import ctypes
    class P(ctypes.Structure):_fields_=[('ac',ctypes.c_ubyte),('f',ctypes.c_ubyte),('pct',ctypes.c_ubyte),('r',ctypes.c_ubyte),('a',ctypes.c_ulong),('b',ctypes.c_ulong)]
    p=P();ctypes.windll.kernel32.GetSystemPowerStatus(ctypes.byref(p));return p.ac==0 and p.pct<20
def work():
    while True:
        with lock:
            if not queue or state['stop']:return
            i,j=queue.pop(0)
        if low():state['stop']='мало заряда, ноутбук не на зарядке';say(state['stop']);save();return
        mark=os.path.join(out,'job-'+'-'.join(j[1:3]).replace(',','.')+'.done')
        for n in range(2):
            if os.path.exists(mark):break
            t=time.time();e=dict(os.environ,OUTDIR='out-'+name,TAG=str(i),EXT='.webp',PYTHONUTF8='1')
            exe=[bpy.app.binary_path,'-b','--factory-startup','-P','gpu.py','--'] if bpy.app.binary_path else [sys.executable,'gpu.py','--']
            with open(os.path.join(out,f'job{i:02d}.log'),'w',encoding='utf-8') as f:c=subprocess.run(exe+j,stdout=f,stderr=subprocess.STDOUT,env=e,creationflags=0x4000 if win else 0).returncode      # 0x4000: ниже обычного приоритета
            say(f'{" ".join(j)}: код {c}, {time.time()-t:.0f} с')
        with lock:
            if os.path.exists(mark):state['done']+=1
            else:state['failed'].append(' '.join(j))
            save()
if win:
    import ctypes;ctypes.windll.kernel32.SetThreadExecutionState(0x80000001)
say(f'начало, заданий {len(J)}');save();T=[threading.Thread(target=work) for _ in range(int(os.environ.get('N','2')))]
for t in T:t.start();time.sleep(3)
for t in T:t.join()
if win:ctypes.windll.kernel32.SetThreadExecutionState(0x80000000)
say('конец '+json.dumps(state,ensure_ascii=False));save()
