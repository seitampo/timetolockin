# кадры на показ: bash show.sh 1 24 50. Ждёт, пока чужой Blender закончит
while tasklist 2>/dev/null | grep -qi '^blender.exe'; do sleep 3; done
export OUTDIR=out-sling PYTHONUTF8=1; mkdir -p out-sling
"/c/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup -P gpu.py -- sling.py show "$1" "$2" "$3" > "out-sling/log-show-$1.txt" 2>&1; echo "код $?"; grep -E "Error|error:|Traceback|line [0-9]+|нет " "out-sling/log-show-$1.txt" | grep -v HIP | head -20
