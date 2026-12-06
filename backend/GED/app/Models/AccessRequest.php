<?php

namespace App\Models;

use App\Enums\AccessLevel;
use App\Enums\AccessRequestStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\DB;

class AccessRequest extends Model
{
    protected $fillable = ['document_id', 'user_id', 'requested_level', 'reason'];

    protected function casts(): array
    {
        return [
            'requested_level' => AccessLevel::class,
            'status' => AccessRequestStatus::class,
            'processed_at' => 'datetime',
        ];
    }

    /** Accepter la demande crée un partage (RG19) */
    public function approve(User $by, ?string $response = null): Share
    {
        return DB::transaction(function () use ($by, $response) {
            $this->forceFill([
                'status' => AccessRequestStatus::Approved,
                'response' => $response,
                'processed_by' => $by->id,
                'processed_at' => now(),
            ])->save();

            return Share::create([
                'document_id' => $this->document_id,
                'shared_by' => $by->id,
                'user_id' => $this->user_id,
                'access_level' => $this->requested_level,
            ]);
        });
    }

    public function reject(User $by, ?string $response = null): void
    {
        $this->forceFill([
            'status' => AccessRequestStatus::Rejected,
            'response' => $response,
            'processed_by' => $by->id,
            'processed_at' => now(),
        ])->save();
    }

    public function document(): BelongsTo
    {
        return $this->belongsTo(Document::class);
    }

    public function requester(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function processor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'processed_by');
    }
}
