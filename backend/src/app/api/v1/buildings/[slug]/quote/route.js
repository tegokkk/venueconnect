import { bookingService } from '@/server/services/booking.service';
import { buildingRepository } from '@/server/repositories/building.repository';
import { NotFoundError } from '@/server/errors';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function GET(request, { params }) {
  try {
    const { slug } = await params;
    const building = await buildingRepository.findByIdOrSlug(slug);
    if (!building?.publicRentalEnabled) throw new NotFoundError('Building not found');
    const query = new URL(request.url).searchParams;
    const quote = await bookingService.getRentalQuote(building.id, query.get('startsAt'), query.get('endsAt'));
    return successResponse(quote);
  } catch (error) {
    return errorResponse(error);
  }
}
