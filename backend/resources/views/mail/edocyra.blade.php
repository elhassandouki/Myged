{{--
    MYGED — modèle des e-mails E-docyra (code de réinitialisation, sauvegardes).
    Mise en page en tableaux et styles en ligne : c'est ce que les messageries
    (Gmail, Outlook…) affichent correctement. Variables : voir App\Support\EdocyraMail.
--}}
@php
    $logoPath = resource_path('images/mail/edocyra-logo.png');
    $logoSrc = isset($message)
        ? $message->embed($logoPath)
        : 'data:image/png;base64,'.base64_encode((string) file_get_contents($logoPath));
    $font = "'Outfit', 'Segoe UI', Helvetica, Arial, sans-serif";
    $tones = [
        'success' => ['#ECFDF3', '#027A48'],
        'warning' => ['#FFFAEB', '#B54708'],
        'error' => ['#FEF3F2', '#B42318'],
        'info' => ['#EEF4FF', '#3538CD'],
    ];
@endphp
<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>{{ $title }}</title>
<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600&display=swap" rel="stylesheet">
</head>
<body style="margin:0;padding:0;background:#F2F4F7;font-family:{!! $font !!};color:#344054;">
@if (! empty($preheader))
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">{{ $preheader }}</div>
@endif
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F2F4F7;">
<tr><td align="center" style="padding:32px 12px;">
  <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px;background:#FFFFFF;border:1px solid #EAECF0;border-radius:16px;overflow:hidden;">
    <tr><td style="padding:36px 40px 0 40px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td valign="middle"><img src="{{ $logoSrc }}" width="133" height="24" alt="E-docyra" style="display:block;border:0;height:24px;width:auto;"></td>
          <td valign="middle" align="right" style="font-size:13px;color:#667085;white-space:nowrap;">{{ $dateLine }}</td>
        </tr>
      </table>
    </td></tr>
    <tr><td style="padding:28px 40px 0 40px;">
      <div style="width:48px;height:4px;background:#465FFF;border-radius:2px;font-size:0;line-height:0;">&nbsp;</div>
    </td></tr>
    <tr><td style="padding:22px 40px 0 40px;">
      <h1 style="margin:0;font-size:21px;line-height:1.35;font-weight:600;color:#101828;font-family:{!! $font !!};">Objet : {{ $title }}</h1>
    </td></tr>
    @if (! empty($badge))
    @php [$badgeBg, $badgeFg] = $tones[$badge['tone']] ?? $tones['info']; @endphp
    <tr><td style="padding:14px 40px 0 40px;">
      <span style="display:inline-block;padding:4px 12px;border-radius:999px;background:{{ $badgeBg }};color:{{ $badgeFg }};font-size:13px;font-weight:500;">{{ $badge['label'] }}</span>
    </td></tr>
    @endif
    <tr><td style="padding:20px 40px 0 40px;font-size:15px;line-height:1.65;color:#475467;">
      @if (! empty($greeting))
      <p style="margin:0 0 14px 0;">{{ $greeting }}</p>
      @endif
      @foreach ($lines ?? [] as $line)
      <p style="margin:0 0 14px 0;">{{ $line }}</p>
      @endforeach
    </td></tr>
    @if (! empty($code))
    <tr><td style="padding:6px 40px 6px 40px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F5F8FF;border:1px solid #D1E0FF;border-radius:12px;">
        <tr><td align="center" style="padding:18px 12px;font-size:32px;line-height:1;font-weight:600;letter-spacing:10px;color:#2A31D8;font-family:{!! $font !!};">{{ $code }}</td></tr>
      </table>
    </td></tr>
    @endif
    @if (! empty($details))
    <tr><td style="padding:6px 40px 4px 40px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;font-size:14px;">
        @foreach ($details as [$label, $value])
        <tr>
          <td style="padding:9px 12px 9px 0;border-bottom:1px solid #F2F4F7;color:#667085;width:42%;vertical-align:top;">{{ $label }}</td>
          <td style="padding:9px 0;border-bottom:1px solid #F2F4F7;color:#101828;font-weight:500;vertical-align:top;">{{ $value }}</td>
        </tr>
        @endforeach
      </table>
    </td></tr>
    @endif
    @if (! empty($action))
    <tr><td style="padding:22px 40px 0 40px;">
      <a href="{{ $action['url'] }}" style="display:inline-block;padding:12px 22px;background:#465FFF;border-radius:10px;color:#FFFFFF;font-size:14px;font-weight:600;text-decoration:none;font-family:{!! $font !!};">{{ $action['label'] }}</a>
    </td></tr>
    @endif
    @if (! empty($outro))
    <tr><td style="padding:22px 40px 0 40px;font-size:13px;line-height:1.6;color:#667085;">
      @foreach ($outro as $line)
      <p style="margin:0 0 10px 0;">{{ $line }}</p>
      @endforeach
    </td></tr>
    @endif
    <tr><td style="padding:34px 40px 0 40px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid #EAECF0;">
        <tr>
          <td style="padding:16px 0 30px 0;font-size:12px;color:#667085;">E-docyra</td>
          <td align="right" style="padding:16px 0 30px 0;font-size:12px;color:#667085;">{{ $website }}</td>
        </tr>
      </table>
    </td></tr>
    <tr><td style="height:6px;line-height:6px;font-size:0;background:#465FFF;background-image:linear-gradient(90deg,#9CB9FF 0%,#465FFF 45%,#2A31D8 100%);">&nbsp;</td></tr>
  </table>
</td></tr>
</table>
</body>
</html>
