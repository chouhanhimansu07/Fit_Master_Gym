<?php
function admin_members_page(PDO $d): string {
    $search=trim((string)($_GET['search']??''));
    $planFilter=(int)($_GET['plan']??0);
    $statusFilter=(string)($_GET['status']??'');
    $page=max(1,(int)($_GET['p']??1));
    $perPage=10;

    $where=['1=1'];$params=[];
    if($search!==''){$where[]='(m.name LIKE ? OR m.email LIKE ? OR m.phone LIKE ? OR m.candidate_id LIKE ? OR m.username LIKE ?)';$needle='%'.$search.'%';array_push($params,$needle,$needle,$needle,$needle,$needle);}
    if($planFilter>0){$where[]='s.plan_id=?';$params[]=$planFilter;}
    if($statusFilter==='active')$where[]='m.active=1';
    if($statusFilter==='inactive')$where[]='m.active=0';
    $sql='FROM members m LEFT JOIN subscriptions s ON s.id=(SELECT MAX(id) FROM subscriptions WHERE member_id=m.id) LEFT JOIN membership_plans p ON p.id=s.plan_id WHERE '.implode(' AND ',array_where($where));
    $count=$d->prepare('SELECT COUNT(*) '.$sql);$count->execute($params);$total=(int)$count->fetchColumn();
    $pages=max(1,(int)ceil($total/$perPage));$page=min($page,$pages);$offset=($page-1)*$perPage;
    $q=$d->prepare('SELECT m.*,s.start_date,s.end_date,p.name plan '.$sql.' ORDER BY m.created_at DESC LIMIT '.(int)$perPage.' OFFSET '.(int)$offset);
    $q->execute($params);$rows=$q->fetchAll();
    $plans=$d->query('SELECT id,name,duration_months FROM membership_plans WHERE active=1 ORDER BY id')->fetchAll();
    $planOptions='';foreach($plans as$p)$planOptions.='<option value="'.$p['id'].'">'.e($p['name']).' · '.(int)$p['duration_months'].' months</option>';

    $html='<section class="member-management section"><div class="section-head member-page-head"><div><span class="eyebrow">MEMBER RECORDS</span><h1>MEMBERS MANAGEMENT</h1><p>Manage member profiles, membership information and account status.</p></div></div>';
    $html.='<form class="member-toolbar" method="get"><input type="hidden" name="page" value="admin-members"><label class="member-search"><span>Search members</span><input name="search" value="'.e($search).'" placeholder="Search name, ID, email or phone"></label><label><span>Membership</span><select name="plan"><option value="0">All memberships</option>';
    foreach($plans as$p)$html.='<option value="'.$p['id'].'" '.($planFilter==$p['id']?'selected':'').'>'.e($p['name']).'</option>';
    $html.='</select></label><label><span>Status</span><select name="status"><option value="">All statuses</option><option value="active" '.($statusFilter==='active'?'selected':'').'>Active</option><option value="inactive" '.($statusFilter==='inactive'?'selected':'').'>Deactivated</option></select></label><button class="btn outline toolbar-button" type="submit">Apply filters</button><button type="button" class="btn primary add-member-button" data-open-modal="add-member-modal">+ Add New Member</button></form>';
    $html.='<div class="member-results"><span>'.(int)$total.' member'.($total===1?'':'s').' found</span></div><div class="table-wrap member-table-wrap"><table class="member-table"><thead><tr><th>Candidate ID</th><th>Full Name</th><th>Email</th><th>Phone</th><th>Age</th><th>Gender</th><th>Membership Plan</th><th>Start Date</th><th>Expiry Date</th><th>Account Status</th><th>Action</th></tr></thead><tbody>';
    foreach($rows as$r){
        $modalId='edit-member-'.$r['id'];
        $gender=$r['gender']??'';
        if(!empty($r['password_changed_at']))$credentialControl='<p class="credential-status changed">User changed password.</p>';
        elseif(!empty($r['initial_password_encrypted']))$credentialControl='<form method="post" class="credential-view-action">'.formcsrf().'<input type="hidden" name="action" value="view-member-initial-password"><input type="hidden" name="id" value="'.(int)$r['id'].'"><button class="btn outline" type="submit">View initial password</button></form>';
        else $credentialControl='<p class="credential-status">Initial password unavailable for this account.</p>';
        $html.='<tr><td><strong>'.e($r['candidate_id']).'</strong></td><td>'.e($r['name']).'</td><td>'.e($r['email']).'</td><td>'.e($r['phone']).'</td><td>'.e((string)($r['age']??'—')).'</td><td>'.e($gender!==''?$gender:'—').'</td><td>'.e($r['plan']??'—').'</td><td>'.e($r['start_date']??'—').'</td><td>'.e($r['end_date']??'—').'</td><td><span class="status-pill '.($r['active']?'active':'inactive').'">'.($r['active']?'Active':'Deactivated').'</span></td><td><button type="button" class="icon-button edit-member-button" aria-label="Edit '.e($r['name']).'" data-open-modal="'.$modalId.'" title="Edit member">'.ui_icon('edit').'</button>'.(!$r['active']?'<form method="post" class="inline-delete" onsubmit="return confirm(\'Permanently delete this member and related account records?\')">'.formcsrf().'<input type="hidden" name="action" value="delete-member"><input type="hidden" name="id" value="'.$r['id'].'"><button class="icon-button danger-icon" aria-label="Delete deactivated member" title="Delete member">'.ui_icon('delete').'</button></form>':'').'</td></tr>';
        $html.='<dialog class="member-modal" id="'.$modalId.'"><form method="dialog" class="modal-close-form"><button aria-label="Close">'.ui_icon('close').'</button></form><div class="modal-content"><span class="eyebrow">EDIT MEMBER</span><h2>'.e($r['name']).'</h2><form method="post">'.formcsrf().'<input type="hidden" name="action" value="update-member"><input type="hidden" name="id" value="'.$r['id'].'"><div class="form-grid"><label>Full name<input required maxlength="120" name="name" value="'.e($r['name']).'"></label><label>Email<input required type="email" name="email" value="'.e($r['email']).'"></label><label>Phone<input required name="phone" value="'.e($r['phone']).'"></label><label>Age<input type="number" min="14" max="100" name="age" value="'.e((string)($r['age']??'')).'"></label><label>Gender<select required name="gender">'.gender_options($gender).'</select></label><label>Username<input required maxlength="80" name="username" value="'.e($r['username']).'"></label><label class="span2">Address<textarea name="address" rows="3">'.e($r['address']??'').'</textarea></label></div><div class="modal-actions"><button class="btn primary" type="submit">Save changes</button></div></form>'.$credentialControl.'<form method="post" class="remove-form" onsubmit="return confirm(\'Deactivate this member portal account?\')">'.formcsrf().'<input type="hidden" name="action" value="'.($r['active']?'remove-member':'restore-member').'"><input type="hidden" name="id" value="'.$r['id'].'"><button class="btn '.($r['active']?'danger':'outline').'">'.($r['active']?'Deactivate portal access':'Restore portal access').'</button></form>'.(!$r['active']?'<form method="post" class="remove-form" onsubmit="return confirm(\'Permanently delete this deactivated member and related payment and subscription records?\')">'.formcsrf().'<input type="hidden" name="action" value="delete-member"><input type="hidden" name="id" value="'.$r['id'].'"><button class="icon-button danger-icon" type="submit" aria-label="Delete deactivated member" title="Delete member">'.ui_icon('delete').'</button></form>':'').'</div></dialog>';
    }
    if(!$rows)$html.='<tr><td colspan="11" class="empty-table">No members match these filters.</td></tr>';
    $html.='</tbody></table></div>';
    if($pages>1){$html.='<nav class="pagination" aria-label="Member pages">';for($i=1;$i<=min($pages,8);$i++){ $params='?page=admin-members&p='.$i.'&search='.rawurlencode($search).'&plan='.$planFilter.'&status='.rawurlencode($statusFilter);$html.='<a class="'.($i==$page?'current':'').'" href="'.$params.'">'.$i.'</a>';}$html.='</nav>'; }

    $html.='<dialog class="member-modal" id="add-member-modal"><form method="dialog" class="modal-close-form"><button aria-label="Close">'.ui_icon('close').'</button></form><div class="modal-content"><span class="eyebrow">NEW ADMISSION</span><h2>Add New Member</h2><p>Credentials are generated securely and displayed once after admission.</p><form method="post">'.formcsrf().'<input type="hidden" name="action" value="add-member"><div class="form-grid"><label>Full name<input required maxlength="120" name="name"></label><label>Email<input required type="email" name="email"></label><label>Phone<input required name="phone"></label><label>Age<input type="number" min="14" max="100" name="age"></label><label>Gender<select required name="gender">'.gender_options('').'</select></label><label>Membership<select required name="plan_id">'.$planOptions.'</select></label><label class="span2">Address<textarea name="address" rows="3"></textarea></label></div><div class="modal-actions"><button class="btn primary" type="submit">Add member</button></div></form></div></dialog>';
    return $html.'</section>';
}
function gender_options(string $selected): string {
    $options=['Male','Female'];$html='<option value="">Select gender</option>';foreach($options as$o)$html.='<option '.($selected==$o?'selected':'').'>'.e($o).'</option>';return $html;
}
function array_where(array $parts): array {return $parts;}
