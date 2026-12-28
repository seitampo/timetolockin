# кадры оркестра: bash runb.sh номер сэмплы процент [папка]. Ждёт, пока чужой Blender закончит
while tasklist 2>/dev/null | grep -qi '^blender.exe'; do sleep 3; done
export OUTDIR=${4:-out-band} PYTHONUTF8=1; mkdir -p $OUTDIR
"/c/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup -P gpu.py -- band.py show "$1" "$2" "$3" > "$OUTDIR/log-$1.txt" 2>&1; echo "$1: код $?"; grep -E "Error|Traceback|line [0-9]+|Time:" "$OUTDIR/log-$1.txt" | grep -v HIP | tail -8
