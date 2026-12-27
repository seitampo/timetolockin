# вся съёмка по очереди, готовое не переснимает: bash queue.sh
while read -r a b c; do
  [ -z "$a" ] && continue; [ -f "out-heli/job-$a-${b//,/.}.done" ] && continue
  bash runh.sh $a $b $c; done < jobs-heli.txt
echo конец
