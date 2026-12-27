# слои игры: bash runh.sh вид кадры сэмплы [вещи]. Ждёт, пока чужой Blender закончит
while tasklist 2>/dev/null | grep -qi '^blender.exe'; do sleep 4; done
export OUTDIR=out-heli EXT=.webp BG=0 PYTHONUTF8=1 TAG="$1-$2"; mkdir -p out-heli
"/c/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup -P gpu.py -- heli.py "$1" "$2" "$3" > "out-heli/log-$1-$2.txt" 2>&1; echo "$1 $2: код $?, $(grep -c '^OK' "out-heli/log-$1-$2.txt") готово"; grep -E "Error|error:|Traceback|line [0-9]+" "out-heli/log-$1-$2.txt" | grep -v HIP | head
