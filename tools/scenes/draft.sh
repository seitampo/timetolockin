# черновик на процессоре, видеокарту не занимает: bash draft.sh 1 8 40
export DEV=CPU OUTDIR=out-draft PYTHONUTF8=1; mkdir -p out-draft
"/c/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup -P gpu.py -- sling.py show "$1" "$2" "$3" > "out-draft/log-$1.txt" 2>&1; echo "$1: код $?"; grep -E "Error|error:|Traceback|line [0-9]+|нет " "out-draft/log-$1.txt" | grep -v HIP | head -20
