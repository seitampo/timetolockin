# слои игры «Рогатка»: bash runs.sh вид кадры сэмплы [папка]. Ждёт, пока чужой Blender закончит. DEV=CPU считает на процессоре и никого не ждёт
[ "$DEV" = CPU ] || while tasklist 2>/dev/null | grep -qi '^blender.exe'; do sleep 4; done
D=${4:-out-sling}; export OUTDIR=$D EXT=.webp BG=0 PYTHONUTF8=1 TAG="$1-$2"; mkdir -p "$D"
"/c/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup -P gpu.py -- sling.py "$1" "$2" "$3" > "$D/log-$1-$2.txt" 2>&1; echo "$1 $2: код $?, $(grep -c '^OK' "$D/log-$1-$2.txt") готово"; grep -E "Error|error:|Traceback|line [0-9]+|рожок" "$D/log-$1-$2.txt" | grep -v HIP | head
