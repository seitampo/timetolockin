# вся съёмка оркестра по очереди, готовое не переснимает: bash queueb.sh [папка]. Ждёт, пока чужой Blender закончит
export OUTDIR=${1:-out-band} EXT=.webp PYTHONUTF8=1; mkdir -p $OUTDIR; n=0
while read -r a b c; do
  n=$((n+1)); [ -z "$a" ] && continue; [ -f "$OUTDIR/job-$a-${b//,/.}.done" ] && continue
  while tasklist 2>/dev/null | grep -qi '^blender.exe'; do sleep 3; done
  t=$SECONDS; TAG=$n "/c/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup -P gpu.py -- band.py $a $b $c > "$OUTDIR/log-$a-$b.txt" 2>&1 </dev/null
  echo "$a $b: код $?, $((SECONDS-t)) с"; grep -E "Error|Traceback" "$OUTDIR/log-$a-$b.txt" | grep -v HIP | tail -3; done < ${JOBS:-jobs-band.txt}
echo конец
