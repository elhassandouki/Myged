{{-- MYGED — version texte des e-mails E-docyra (messageries sans HTML). --}}
E-docyra — {!! $dateLine !!}

Objet : {!! $title !!}
@if (! empty($badge))
{!! $badge['label'] !!}
@endif

@if (! empty($greeting))
{!! $greeting !!}

@endif
@foreach ($lines ?? [] as $line)
{!! $line !!}

@endforeach
@if (! empty($code))
    {!! $code !!}

@endif
@foreach ($details ?? [] as [$label, $value])
{!! $label !!} : {!! $value !!}
@endforeach
@if (! empty($action))

{!! $action['label'] !!} : {!! $action['url'] !!}
@endif
@foreach ($outro ?? [] as $line)

{!! $line !!}
@endforeach

--
E-docyra · {!! $website !!}
