# вся съёмка «Рогатки» по очереди, готовое не переснимает: bash queue-sling.sh
while read -r a b c; do
  [ -z "$a" ] && continue; [ -f "out-sling/job-$a-${b//,/.}.done" ] && continue
  bash runs.sh $a $b $c < /dev/null; done < jobs-sling.txt
echo конец
