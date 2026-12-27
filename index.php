<?php
declare(strict_types=1);
$page=(string)($_GET['page']??'home');
$portal=(string)($_GET['portal']??'');
if($page==='receipt'&&in_array($portal,['admin','member'],true))$sessionContext=$portal;
elseif($page==='setup'||$page==='admin'||str_starts_with($page,'admin-'))$sessionContext='admin';
elseif($page==='member'||str_starts_with($page,'member-'))$sessionContext='member';
else $sessionContext='public';
session_name('FITMASTER_'.strtoupper($sessionContext));
session_start();
require __DIR__ . '/src/app.php';
dispatch();
