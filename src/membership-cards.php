<?php
function plans_html(array $plans):string {
    if(!$plans)return '<p>Memberships are being updated. Check back soon.</p>';
    $html='';
    foreach($plans as $p){
        $months=(int)$p['duration_months'];$final=(float)$p['price']*(100-(float)$p['discount_percent'])/100;
        $html.='<article class="plan-card '.($p['popular']?'popular':'').'">'
            .'<div class="plan-top"><span class="eyebrow">'.$months.' MONTH'.($months===1?'':'S').'</span>'.($p['popular']?'<span class="badge">MOST POPULAR</span>':'').'</div>'
            .'<h3 class="plan-name">'.e($p['name']).'</h3><div class="price">&#8377;'.number_format($final).'<small> / '.$months.' month'.($months===1?'':'s').'</small></div>'
            .'<p class="original-price">Original: &#8377;'.number_format((float)$p['price']).($p['discount_percent']?' &bull; '.(float)$p['discount_percent'].'% discount':'').'</p>'
            .'<p>'.e($p['description']).'</p><div class="benefits">'.nl2br(e($p['benefits'])).'</div>'
            .'<a class="btn '.($p['popular']?'primary':'outline').' wide" href="'.url('select-membership').'&plan='.(int)$p['id'].'">Select membership</a></article>';
    }
    return $html;
}
