<?php

define('BOT_TOKEN', '6475685380:AAF1jBpFP_kJU7gcF5ERlLni-wWZLGuy71w');
define('CHAT_ID','1210067003');

function kirimTelegram($pesan) {
	 $pesan = json_encode($pesan);
	 $API =
"https://api.telegram.org/bot".BOT_TOKEN."/sendmessage?chat_id=".CHAT_ID."&text=$pesan";
	 $ch = curl_init();
	 curl_setopt($ch, CURLOPT_RETURNTRANSFER, 1);
	 curl_setopt($ch, CURLOPT_CUSTOMREQUEST, 'POST');
	 curl_setopt($ch, CURLOPT_URL, $API);
	 $result = curl_exec($ch);
	 curl_close($ch);
	 return $result;
}

kirimTelegram("Wah ada data outlier di grafik Quality Control Anda!");

?>
